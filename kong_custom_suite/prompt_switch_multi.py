class PromptSwitchMultiBase1to6:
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
                "separator": ("STRING", {"default": "\n\n", "multiline": False}),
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
    FUNCTION = "combine"
    CATEGORY = "custom/prompt"

    def combine(
        self,
        all_off,
        on_1,
        on_2,
        on_3,
        on_4,
        on_5,
        on_6,
        separator="\n\n",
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

        active_parts = []
        for is_on, text in zip(toggles, prompts):
            if is_on:
                cleaned = (text or "").strip()
                if cleaned:
                    active_parts.append(cleaned)

        base_text = (base_0 or "").strip()
        combined = ([base_text] if base_text else []) + active_parts
        return (separator.join(combined),)