import { app } from "../../scripts/app.js";
import { api } from "../../scripts/api.js";

function parseItems(raw) {
    if (!raw || typeof raw !== "string") return [];
    const trimmed = raw.trim();
    if (!trimmed || trimmed === "[]") return [];
    try {
        const parsed = JSON.parse(trimmed);
        return Array.isArray(parsed) ? parsed : [];
    } catch {
        return [];
    }
}

function getDisplayName(item) {
    const rawName = (item.name || "").trim();
    let baseName = rawName;
    if (item.type === "file") {
        const normalized = rawName.replace(/\\/g, "/");
        const parts = normalized.split("/").filter(Boolean);
        if (parts.length > 0) {
            baseName = parts[parts.length - 1];
        }
    }
    return baseName + (item.version ? ` (${item.version})` : "");
}

function hideOriginalWidget(widget) {
    if (!widget) return;
    widget.computeSize = () => [0, -4];
    widget.hidden = true;
    widget.options = widget.options || {};
    widget.options.hidden = true;
    for (const key of ["element", "inputEl"]) {
        const el = widget[key];
        if (el?.style) {
            el.style.display = "none";
            el.style.visibility = "hidden";
            el.style.height = "0";
            el.style.overflow = "hidden";
        }
    }
}

app.registerExtension({
    name: "KongCustom.WorkflowManifestUI",
    async nodeCreated(node) {
        if (
            node.comfyClass !== "KongWorkflowManifestNode" &&
            node.comfyClass !== "WorkflowManifestNode"
        ) {
            return;
        }

        const dataWidget = node.widgets?.find((w) => w.name === "manifest_data");
        if (!dataWidget) return;

        hideOriginalWidget(dataWidget);

        let items = parseItems(dataWidget.value);
        let configuredFromWorkflow = false;
        let hasAutoSizedOnce = false;
        let lastForcedSize = null;
        let editingIndex = -1; // -1 = 추가 모드, 0 이상 = 수정 모드

        const container = document.createElement("div");
        container.style.cssText =
            "background:#181a20;border:1px solid #2e3340;border-radius:8px;padding:8px;color:#e5e7eb;font-family:sans-serif;font-size:12px;box-sizing:border-box;width:100%;height:100%;max-height:100%;overflow-y:auto;overflow-x:hidden;display:flex;flex-direction:column;gap:8px;";
        container.onpointerdown = (e) => e.stopPropagation();
        container.onwheel = (e) => e.stopPropagation();

        const listEl = document.createElement("div");
        listEl.style.cssText = "display:flex;flex-direction:column;gap:5px;min-height:0;";

        const formRow = document.createElement("div");
        formRow.style.cssText = "display:flex;flex-wrap:wrap;gap:4px;min-width:0;align-items:center;";

        const typeSelect = document.createElement("select");
        typeSelect.style.cssText =
            "background:#242834;color:#fff;border:1px solid #3c4254;border-radius:4px;padding:4px;flex-shrink:0;";
        typeSelect.innerHTML = `<option value="node">노드팩</option><option value="file">파일</option>`;

        const nameInput = document.createElement("input");
        nameInput.placeholder = "노드명 또는 models/... 경로";
        nameInput.style.cssText =
            "flex:1 1 120px;min-width:90px;background:#242834;color:#fff;border:1px solid #3c4254;border-radius:4px;padding:4px 6px;";

        const verInput = document.createElement("input");
        verInput.placeholder = "버전(선택)";
        verInput.style.cssText =
            "width:68px;min-width:56px;background:#242834;color:#fff;border:1px solid #3c4254;border-radius:4px;padding:4px 6px;";

        const urlInput = document.createElement("input");
        urlInput.placeholder = "URL(선택)";
        urlInput.style.cssText =
            "flex:1 1 120px;min-width:90px;background:#242834;color:#fff;border:1px solid #3c4254;border-radius:4px;padding:4px 6px;";

        const addBtn = document.createElement("button");
        addBtn.textContent = "+ 추가";
        addBtn.style.cssText =
            "background:#2563eb;color:#fff;border:none;border-radius:4px;padding:4px 9px;cursor:pointer;font-weight:600;flex-shrink:0;";

        const cancelBtn = document.createElement("button");
        cancelBtn.textContent = "취소";
        cancelBtn.style.cssText =
            "background:#4b5563;color:#fff;border:none;border-radius:4px;padding:4px 9px;cursor:pointer;font-weight:600;flex-shrink:0;display:none;";

        const checkBtn = document.createElement("button");
        checkBtn.textContent = "✓ 설치 여부 확인";
        checkBtn.style.cssText =
            "background:#16a34a;color:#fff;border:none;border-radius:4px;padding:5px 10px;cursor:pointer;font-weight:600;width:100%;flex-shrink:0;";

        formRow.append(typeSelect, nameInput, verInput, urlInput, addBtn, cancelBtn);
        container.append(listEl, formRow, checkBtn);

        node.addDOMWidget("manifest_panel", "div", container, {
            serialize: false,
            hideOnZoom: false,
        });

        const MIN_W = 320;
        const MIN_H = 200;

        function clampSize(w, h) {
            return [Math.max(MIN_W, w || MIN_W), Math.max(MIN_H, h || MIN_H)];
        }

        function forceSize(w, h) {
            const [nw, nh] = clampSize(w, h);
            node.setSize([nw, nh]);
            lastForcedSize = [nw, nh];
            syncContainerSize();
            app.graph?.setDirtyCanvas?.(true, true);
        }

        function syncContainerSize() {
            const nodeW = node.size?.[0] || MIN_W;
            const nodeH = node.size?.[1] || MIN_H;
            const innerW = Math.max(220, nodeW - 24);
            const innerH = Math.max(120, nodeH - 88);
            container.style.width = `${innerW}px`;
            container.style.height = `${innerH}px`;
            container.style.maxHeight = `${innerH}px`;
        }

        function setEditMode(index) {
            editingIndex = index;
            if (index < 0) {
                // 추가 모드로 복귀
                addBtn.textContent = "+ 추가";
                addBtn.style.background = "#2563eb";
                cancelBtn.style.display = "none";
                typeSelect.value = "node";
                nameInput.value = "";
                verInput.value = "";
                urlInput.value = "";
                nameInput.placeholder = "노드명 또는 models/... 경로";
            } else {
                // 수정 모드
                const item = items[index];
                if (!item) return;
                addBtn.textContent = "✓ 수정 저장";
                addBtn.style.background = "#d97706";
                cancelBtn.style.display = "inline-block";
                typeSelect.value = item.type === "file" ? "file" : "node";
                nameInput.value = item.name || "";
                verInput.value = item.version || "";
                urlInput.value = item.url || "";
                nameInput.placeholder = "수정할 이름/경로";
                nameInput.focus();
            }
        }

        function renderList() {
            listEl.innerHTML = "";
            if (items.length === 0) {
                const empty = document.createElement("div");
                empty.textContent = "등록된 항목이 없습니다. 아래에서 추가해 주세요.";
                empty.style.cssText = "color:#9ca3af;padding:4px;";
                listEl.appendChild(empty);
            } else {
                items.forEach((item, idx) => {
                    const row = document.createElement("div");
                    row.style.cssText =
                        "display:flex;align-items:center;justify-content:space-between;gap:6px;background:#222631;padding:5px 7px;border-radius:6px;min-width:0;";

                    // 수정 중인 행 강조
                    if (editingIndex === idx) {
                        row.style.outline = "1px solid #d97706";
                        row.style.background = "#2a2418";
                    }

                    const left = document.createElement("div");
                    left.style.cssText =
                        "display:flex;align-items:center;gap:5px;flex-wrap:wrap;min-width:0;flex:1;";

                    const badge = document.createElement("span");
                    if (item.ok === true) {
                        badge.textContent = "✓ OK";
                        badge.style.cssText =
                            "background:#14532d;color:#4ade80;border:1px solid #22c55e;border-radius:4px;padding:1px 6px;font-weight:700;font-size:11px;flex-shrink:0;";
                    } else if (item.ok === false) {
                        badge.textContent = "✕ MISSING";
                        badge.style.cssText =
                            "background:#450a0a;color:#f87171;border:1px solid #ef4444;border-radius:4px;padding:1px 6px;font-weight:700;font-size:11px;flex-shrink:0;";
                    } else {
                        badge.textContent = "• 미확인";
                        badge.style.cssText =
                            "background:#2d3240;color:#cbd5e1;border-radius:4px;padding:1px 6px;font-size:11px;flex-shrink:0;";
                    }

                    const kindTag = document.createElement("span");
                    kindTag.textContent = item.type === "file" ? "[파일]" : "[노드팩]";
                    kindTag.style.cssText = "color:#93c5fd;font-size:11px;flex-shrink:0;";

                    const titleSpan = document.createElement("span");
                    titleSpan.textContent = getDisplayName(item);
                    titleSpan.title = item.name || "";
                    titleSpan.style.cssText =
                        "font-weight:600;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;max-width:100%;";

                    left.append(badge, kindTag, titleSpan);

                    const actions = document.createElement("div");
                    actions.style.cssText = "display:flex;align-items:center;gap:4px;flex-shrink:0;";

                    if (item.url) {
                        const linkBtn = document.createElement("a");
                        linkBtn.textContent = item.type === "file" ? "⬇ 다운로드" : "↗ 열기";
                        linkBtn.href = item.url;
                        linkBtn.target = "_blank";
                        linkBtn.rel = "noopener noreferrer";
                        linkBtn.title = item.url;
                        linkBtn.style.cssText =
                            "background:#1e3a5f;color:#93c5fd;border:1px solid #3b82f6;border-radius:4px;padding:2px 7px;font-size:11px;font-weight:600;text-decoration:none;cursor:pointer;white-space:nowrap;";
                        linkBtn.onpointerdown = (e) => e.stopPropagation();
                        linkBtn.onclick = (e) => e.stopPropagation();
                        actions.appendChild(linkBtn);
                    }

                    // 수정 버튼
                    const editBtn = document.createElement("button");
                    editBtn.textContent = "✎";
                    editBtn.title = "수정";
                    editBtn.style.cssText =
                        "background:#92400e;color:#fde68a;border:none;border-radius:4px;padding:2px 6px;cursor:pointer;font-weight:700;";
                    editBtn.onclick = (e) => {
                        e.stopPropagation();
                        setEditMode(idx);
                        renderList(); // 강조 표시 갱신
                    };
                    actions.appendChild(editBtn);

                    // 삭제 버튼
                    const delBtn = document.createElement("button");
                    delBtn.textContent = "×";
                    delBtn.title = "항목 삭제";
                    delBtn.style.cssText =
                        "background:#374151;color:#f3f4f6;border:none;border-radius:4px;padding:2px 6px;cursor:pointer;font-weight:700;";
                    delBtn.onclick = (e) => {
                        e.stopPropagation();
                        // 수정 중이던 항목을 지우면 추가 모드로 복귀
                        if (editingIndex === idx) {
                            setEditMode(-1);
                        } else if (editingIndex > idx) {
                            editingIndex -= 1;
                        }
                        items.splice(idx, 1);
                        saveAndRender(false, true);
                    };
                    actions.appendChild(delBtn);

                    row.append(left, actions);
                    listEl.appendChild(row);
                });
            }
        }

        function writeWidget() {
            dataWidget.value = JSON.stringify(
                items.map(({ type, name, version, url }) => ({
                    type,
                    name,
                    version,
                    url,
                }))
            );
        }

        function saveAndRender(shouldExpandIfNeeded = false, syncWidget = true) {
            if (syncWidget) {
                writeWidget();
            }
            renderList();

            requestAnimationFrame(() => {
                const curW = Math.max(node.size?.[0] || 380, MIN_W);
                let curH = node.size?.[1] || MIN_H;

                if (!hasAutoSizedOnce || shouldExpandIfNeeded) {
                    const neededH = Math.min(560, Math.max(MIN_H, container.scrollHeight + 100));
                    if (!hasAutoSizedOnce) {
                        curH = neededH;
                        hasAutoSizedOnce = true;
                    } else if (neededH > curH) {
                        curH = neededH;
                    }
                    forceSize(curW, curH);
                } else {
                    forceSize(curW, curH);
                }
            });
        }

        async function runCheck() {
            if (items.length === 0) {
                saveAndRender(false, false);
                return;
            }
            checkBtn.textContent = "확인 중...";
            checkBtn.disabled = true;
            try {
                const resp = await api.fetchApi("/kong_manifest/check", {
                    method: "POST",
                    headers: { "Content-Type": "application/json" },
                    body: JSON.stringify({ items }),
                });
                const data = await resp.json();
                if (Array.isArray(data.results)) {
                    items = items.map((orig, i) => ({
                        ...orig,
                        ok: data.results[i] ? Boolean(data.results[i].ok) : null,
                    }));
                    saveAndRender(false, false);
                }
            } finally {
                checkBtn.textContent = "✓ 설치 여부 확인";
                checkBtn.disabled = false;
            }
        }

        // 배경 불투명 처리 (글씨 비침 방지)
        const prevOnDrawBackground = node.onDrawBackground;
        node.onDrawBackground = function (ctx) {
            if (!this.flags?.collapsed) {
                ctx.fillStyle = this.bgcolor || "#2a2a2a";
                ctx.fillRect(0, 0, this.size[0], this.size[1]);
            }
            return prevOnDrawBackground?.apply(this, arguments);
        };

        const prevOnConfigure = node.onConfigure;
        node.onConfigure = function (info) {
            configuredFromWorkflow = true;
            setEditMode(-1); // 로드 시 추가 모드로 초기화

            if (info?.size && Array.isArray(info.size) && info.size.length >= 2) {
                forceSize(info.size[0], info.size[1]);
                hasAutoSizedOnce = true;
            }

            if (prevOnConfigure) {
                prevOnConfigure.apply(this, arguments);
            }

            let restoredRaw = dataWidget.value;
            if ((!restoredRaw || restoredRaw === "[]") && Array.isArray(info?.widgets_values)) {
                const candidate = info.widgets_values.find(
                    (v) => typeof v === "string" && v.trim().startsWith("[")
                );
                if (candidate) {
                    restoredRaw = candidate;
                    dataWidget.value = candidate;
                }
            }

            items = parseItems(restoredRaw);

            requestAnimationFrame(() => {
                if (lastForcedSize) {
                    forceSize(lastForcedSize[0], lastForcedSize[1]);
                }
                saveAndRender(false, false);
                runCheck();
            });
        };

        const prevOnResize = node.onResize;
        node.onResize = function (size) {
            if (Array.isArray(size)) {
                size[0] = Math.max(MIN_W, size[0]);
                size[1] = Math.max(MIN_H, size[1]);
                lastForcedSize = [size[0], size[1]];
            }
            if (prevOnResize) {
                prevOnResize.apply(this, arguments);
            }
            syncContainerSize();
        };

        // 추가 / 수정 저장
        addBtn.onclick = () => {
            const name = nameInput.value.trim();
            if (!name) {
                nameInput.focus();
                return;
            }

            const payload = {
                type: typeSelect.value,
                name,
                version: verInput.value.trim(),
                url: urlInput.value.trim(),
                ok: null, // 수정 시 다시 미확인 상태로
            };

            if (editingIndex >= 0 && editingIndex < items.length) {
                // 수정
                items[editingIndex] = payload;
                setEditMode(-1);
                saveAndRender(false, true);
            } else {
                // 추가
                items.push(payload);
                setEditMode(-1);
                saveAndRender(true, true);
            }
        };

        cancelBtn.onclick = () => {
            setEditMode(-1);
            renderList();
        };

        checkBtn.onclick = runCheck;

        setTimeout(() => {
            if (!configuredFromWorkflow) {
                items = parseItems(dataWidget.value);
                forceSize(380, 260);
                hasAutoSizedOnce = true;
                saveAndRender(false, true);
                runCheck();
            }
        }, 0);
    },
});