// Markers that early development builds wrote into user profiles. The kit finds its own entries by
// them, so they stay byte for byte: do not translate or reformat them.

// VS Code: empty customendpoint groups that introduced the entries of one source.
export const LEGACY_OPENCODE = "+++++++ CONFIGURACAO OPENCODE +++++++";
export const LEGACY_FREE = "+++++++ CONFIGURACAO FREELLMAPI +++++++";

// Copilot CLI: the _comment of each provider entry, by provider name: [provider ID, comment].
export const LEGACY_COPILOT_GROUPS = {
  "opencode-go": ["opencode", "+++++++ OPENCODE GO (PLANO GO) +++++++"],
  "opencode-free-go": ["opencode", "+++++++ OPENCODE FREE (GRATIS NO GO) +++++++"],
  "opencode-payg": ["opencode", "+++++++ OPENCODE PAYG (PAY-AS-YOU-GO) +++++++"],
  freellmapi: ["freellmapi", "+++++++ FREELLMAPI (100% GRATIS SMART ROUTER) +++++++"],
};
