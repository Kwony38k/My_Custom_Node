from .workflow_manifest import WorkflowManifestNode
from .prompt_switch import PromptSwitchBase1to6
from .prompt_switch_multi import PromptSwitchMultiBase1to6

NODE_CLASS_MAPPINGS = {
    "KongWorkflowManifestNode": WorkflowManifestNode,
    "PromptSwitchBase1to6": PromptSwitchBase1to6,
    "PromptSwitchMultiBase1to6": PromptSwitchMultiBase1to6,
}

NODE_DISPLAY_NAME_MAPPINGS = {
    "KongWorkflowManifestNode": "Kong Workflow Manifest",
    "PromptSwitchBase1to6": "Prompt Switch (Base + 1~6)",
    "PromptSwitchMultiBase1to6": "Prompt Switch Multi (Base + 1~6)",
}

WEB_DIRECTORY = "./js"

__all__ = ["NODE_CLASS_MAPPINGS", "NODE_DISPLAY_NAME_MAPPINGS", "WEB_DIRECTORY"]