# Home Manager module for tree-sitter-cadence
#
# Usage in your home-manager configuration:
#   imports = [ /path/to/tree-sitter-cadence/nix/home-manager.nix ];
#   programs.tree-sitter-cadence.enable = true;
#
# Or with flakes:
#   imports = [ tree-sitter-cadence.homeManagerModules.default ];

{ config, lib, pkgs, ... }:

let
  cfg = config.programs.tree-sitter-cadence;

  tree-sitter-cadence-grammar = pkgs.stdenv.mkDerivation {
    pname = "tree-sitter-cadence";
    version = "0.1.0";

    src = ./..;

    nativeBuildInputs = with pkgs; [ nodejs tree-sitter ];

    buildPhase = ''
      if [ ! -f src/parser.c ]; then
        tree-sitter generate
      fi
    '';

    installPhase = ''
      mkdir -p $out/{parser,queries}
      cp src/parser.c $out/parser/
      if [ -d src/tree_sitter ]; then
        cp -r src/tree_sitter $out/parser/
      fi
      cp queries/*.scm $out/queries/
      cp grammar.js $out/
    '';

    meta = with lib; {
      description = "Tree-sitter grammar for Cadence";
      license = licenses.asl20;
    };
  };

in {
  options.programs.tree-sitter-cadence = {
    enable = lib.mkEnableOption "tree-sitter grammar for Cadence";

    package = lib.mkOption {
      type = lib.types.package;
      default = tree-sitter-cadence-grammar;
      description = "The tree-sitter-cadence package to use";
    };

    enableNeovim = lib.mkOption {
      type = lib.types.bool;
      default = true;
      description = "Whether to configure Neovim with Cadence treesitter support";
    };
  };

  config = lib.mkIf cfg.enable {
    home.packages = [ cfg.package ];

    # Copy query files for Neovim
    xdg.configFile = lib.mkIf cfg.enableNeovim {
      "nvim/queries/cadence/highlights.scm".source =
        "${cfg.package}/queries/highlights.scm";
      "nvim/queries/cadence/locals.scm".source =
        "${cfg.package}/queries/locals.scm";

      # Filetype detection
      "nvim/ftdetect/cadence.lua".text = ''
        vim.filetype.add({
          extension = {
            cdc = "cadence",
          },
        })
      '';

      # Auto-setup for nvim-treesitter
      "nvim/lua/cadence-treesitter.lua".text = ''
        local M = {}

        function M.setup()
          local ok, parsers = pcall(require, "nvim-treesitter.parsers")
          if not ok then
            return
          end

          local parser_config = parsers.get_parser_configs()

          parser_config.cadence = {
            install_info = {
              url = "${cfg.package}",
              files = { "parser/parser.c" },
              generate_requires_npm = false,
              requires_generate_from_grammar = false,
            },
            filetype = "cadence",
          }
        end

        return M
      '';
    };
  };
}
