import fnmatch
import glob
import os
import re
from aiohttp import web
import folder_paths
from server import PromptServer


def _normalize(text: str) -> str:
    return re.sub(r"[^a-z0-9]", "", (text or "").lower().strip())


def _get_installed_custom_nodes() -> set[str]:
    found = set()
    for base_dir in folder_paths.get_folder_paths("custom_nodes"):
        if not os.path.isdir(base_dir):
            continue
        for item in os.listdir(base_dir):
            full = os.path.join(base_dir, item)
            if os.path.isdir(full) and not item.startswith("."):
                found.add(_normalize(item))
    return found


def _match_pattern_or_path(pattern_path: str) -> bool:
    has_wildcard = any(ch in pattern_path for ch in ("*", "?", "["))
    if has_wildcard:
        return len(glob.glob(pattern_path, recursive=True)) > 0
    return os.path.exists(pattern_path)


def _get_search_roots() -> list[str]:
    roots: list[str] = []

    def add_dir(p: str | None) -> None:
        if not p:
            return
        norm = os.path.normpath(p)
        if os.path.isdir(norm) and norm not in roots:
            roots.append(norm)

    add_dir(os.path.join(folder_paths.base_path, "models"))
    add_dir(r"E:\ComfyUI_data\models")
    add_dir(folder_paths.base_path)
    add_dir(r"E:\ComfyUI_data")

    for folder_type in folder_paths.folder_names_and_paths:
        for fdir in folder_paths.get_folder_paths(folder_type):
            add_dir(fdir)

    return roots


def _search_by_filename(filename_or_pattern: str) -> bool:
    target = filename_or_pattern.strip().lower()
    if not target:
        return False

    has_wildcard = any(ch in target for ch in ("*", "?", "["))
    target_no_ext, target_ext = os.path.splitext(target)

    for root in _get_search_roots():
        for _dirpath, _dirnames, filenames in os.walk(root):
            for fname in filenames:
                low_fname = fname.lower()
                low_stem, _low_ext = os.path.splitext(low_fname)

                if has_wildcard:
                    if fnmatch.fnmatchcase(low_fname, target) or fnmatch.fnmatchcase(low_stem, target):
                        return True
                else:
                    # 1) 전체 파일명 정확 일치 (예: transformer_int8_convrot.safetensors)
                    if low_fname == target:
                        return True
                    # 2) 확장자를 빼고 이름만 넣은 경우 일치 (예: flashdecoder -> flashdecoder.safetensors)
                    if not target_ext and low_stem == target_no_ext:
                        return True

    return False


def _check_file_exists(rel_or_abs_path: str) -> bool:
    cleaned = (rel_or_abs_path or "").strip().lstrip("-").strip().strip('"').strip("'")
    if not cleaned:
        return False

    if os.path.isabs(cleaned):
        return _match_pattern_or_path(cleaned)

    normalized_rel = cleaned.replace("\\", "/").lstrip("/")
    candidate_roots = [folder_paths.base_path, "E:/ComfyUI_data"]

    for root in candidate_roots:
        if _match_pattern_or_path(os.path.join(root, normalized_rel)):
            return True

    if normalized_rel.startswith("models/"):
        sub_path = normalized_rel[len("models/") :]
        parts = sub_path.split("/", 1)
        if len(parts) == 2:
            folder_key, rest = parts
            if folder_key in folder_paths.folder_names_and_paths:
                for fdir in folder_paths.get_folder_paths(folder_key):
                    if _match_pattern_or_path(os.path.join(fdir, rest)):
                        return True
        elif len(parts) == 1:
            folder_key = parts[0]
            if folder_key in folder_paths.folder_names_and_paths:
                for fdir in folder_paths.get_folder_paths(folder_key):
                    if os.path.isdir(fdir):
                        return True

    for folder_type in folder_paths.folder_names_and_paths:
        for fdir in folder_paths.get_folder_paths(folder_type):
            if _match_pattern_or_path(os.path.join(fdir, normalized_rel)):
                return True

    # 경로 없이 파일명만 넣은 경우 등록된 모델/작업 폴더 전체에서 자동 검색
    if "/" not in normalized_rel:
        return _search_by_filename(normalized_rel)

    return False


@PromptServer.instance.routes.post("/kong_manifest/check")
async def kong_manifest_check(request):
    data = await request.json()
    items = data.get("items", [])
    installed_nodes = _get_installed_custom_nodes()

    results = []
    for item in items:
        item_type = item.get("type", "node")
        name = (item.get("name") or "").strip()
        version = (item.get("version") or "").strip()
        url = (item.get("url") or "").strip()

        if not name:
            continue

        if item_type == "file":
            ok = _check_file_exists(name)
        else:
            ok = _normalize(name) in installed_nodes

        results.append({
            "type": item_type,
            "name": name,
            "version": version,
            "url": url,
            "ok": ok,
        })

    return web.json_response({"results": results})


class WorkflowManifestNode:
    @classmethod
    def INPUT_TYPES(cls):
        return {
            "required": {
                "workflow_name": ("STRING", {"default": "", "multiline": False}),
                "manifest_data": ("STRING", {"default": "[]", "multiline": False}),
            }
        }

    RETURN_TYPES = ("STRING",)
    RETURN_NAMES = ("status_summary",)
    FUNCTION = "summarize"
    CATEGORY = "KongCustom/Workflow"
    OUTPUT_NODE = True

    def summarize(self, workflow_name, manifest_data):
        return (f"[{workflow_name}] manifest saved ({len(manifest_data)} chars)",)