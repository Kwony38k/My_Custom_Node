class PromptSwitchBase1to6:
    @classmethod
    def INPUT_TYPES(cls):
        return {
            "required": {
                "all_off": ("BOOLEAN", {"default": False}),
                "on_1": ("BOOLEAN", {"default": False}),
                "on_2": ("BOOLEAN", {"default": False}),
                "on_3": ("BOOLEAN", {"default": False}),
                "on_4": ("BOOLEAN", {"default": False}),
                "on_5": ("BOOLEAN", {"default": False}),
                "on_6": ("BOOLEAN", {"default": False}),
                "separator": ("STRING", {"default": ", ", "multiline": False}),
            },
            "optional": {
                "base_0": ("STRING", {"forceInput": True, "default": ""}),
                "prompt_1": ("STRING", {"forceInput": True, "default": ""}),
                "prompt_2": ("STRING", {"forceInput": True, "default": ""}),
                "prompt_3": ("STRING", {"forceInput": True, "default": ""}),
                "prompt_4": ("STRING", {"forceInput": True, "default": ""}),
                "prompt_5": ("STRING", {"forceInput": True, "default": ""}),
                "prompt_6": ("STRING", {"forceInput": True, "default": ""}),
            },
        }

    RETURN_TYPES = ("STRING",)
    RETURN_NAMES = ("출력",)
    FUNCTION = "route"
    CATEGORY = "custom/prompt"

    def route(
        self,
        all_off,
        on_1,
        on_2,
        on_3,
        on_4,
        on_5,
        on_6,
        separator=", ",
        base_0="",
        prompt_1="",
        prompt_2="",
        prompt_3="",
        prompt_4="",
        prompt_5="",
        prompt_6="",
    ):
        if all_off:
            return ("",)

        toggles = [on_1, on_2, on_3, on_4, on_5, on_6]
        prompts = [prompt_1, prompt_2, prompt_3, prompt_4, prompt_5, prompt_6]

        selected_scene = ""
        for is_on, text in zip(toggles, prompts):
            if is_on:
                selected_scene = (text or "").strip()
                break

        base_text = (base_0 or "").strip()
        combined = [part for part in (base_text, selected_scene) if part]
        return (separator.join(combined),)