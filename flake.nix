{
  description = "Tree-sitter grammar for Cadence programming language";

  inputs = {
    nixpkgs.url = "github:NixOS/nixpkgs/nixos-unstable";
    flake-utils.url = "github:numtide/flake-utils";
  };

  outputs = { self, nixpkgs, flake-utils }:
    let
      # System-independent outputs
      systemIndependent = {
        # NixOS module
        nixosModules.default = import ./nix/module.nix;
        nixosModules.tree-sitter-cadence = import ./nix/module.nix;

        # Home Manager module
        homeManagerModules.default = import ./nix/home-manager.nix;
        homeManagerModules.tree-sitter-cadence = import ./nix/home-manager.nix;
      };

      # System-dependent outputs
      systemDependent = flake-utils.lib.eachDefaultSystem (system:
        let
          pkgs = nixpkgs.legacyPackages.${system};

          tree-sitter-cadence = pkgs.stdenv.mkDerivation {
            pname = "tree-sitter-cadence";
            version = "0.1.0";
            src = ./.;

            nativeBuildInputs = with pkgs; [ nodejs tree-sitter gcc ];

            buildPhase = ''
              if [ ! -f src/parser.c ]; then
                tree-sitter generate
              fi
              # Build shared library for nvim-treesitter (include scanner for soft keywords)
              if [ -f src/scanner.c ]; then
                $CC -shared -fPIC -I./src -o cadence.so src/parser.c src/scanner.c
              else
                $CC -shared -fPIC -I./src -o cadence.so src/parser.c
              fi
            '';

            installPhase = ''
              mkdir -p $out/{parser,queries,lib}
              cp src/parser.c $out/parser/
              if [ -f src/scanner.c ]; then
                cp src/scanner.c $out/parser/
              fi
              if [ -d src/tree_sitter ]; then
                cp -r src/tree_sitter $out/parser/
              fi
              cp queries/*.scm $out/queries/
              cp grammar.js $out/
              # Install compiled parser
              cp cadence.so $out/lib/
            '';

            meta = with pkgs.lib; {
              description = "Tree-sitter grammar for Cadence";
              homepage = "https://github.com/onflow/cadence";
              license = licenses.asl20;
              platforms = platforms.all;
            };
          };

          # Neovim plugin package
          nvim-treesitter-cadence = pkgs.vimUtils.buildVimPlugin {
            pname = "nvim-treesitter-cadence";
            version = "0.1.0";
            src = pkgs.runCommand "nvim-treesitter-cadence-src" {} ''
              mkdir -p $out/{ftdetect,queries/cadence,lua/cadence,plugin}

              cat > $out/ftdetect/cadence.lua << 'EOF'
              vim.filetype.add({
                extension = {
                  cdc = "cadence",
                },
              })
              EOF

              cp ${tree-sitter-cadence}/queries/*.scm $out/queries/cadence/

              cat > $out/lua/cadence/init.lua << EOF
              local M = {}

              function M.setup()
                local ok, parsers = pcall(require, "nvim-treesitter.parsers")
                if not ok then
                  vim.notify("nvim-treesitter not found", vim.log.levels.WARN)
                  return
                end

                local parser_config = parsers.get_parser_configs()
                parser_config.cadence = {
                  install_info = {
                    url = "${tree-sitter-cadence}",
                    files = { "parser/parser.c", "parser/scanner.c" },
                    generate_requires_npm = false,
                    requires_generate_from_grammar = false,
                  },
                  filetype = "cadence",
                }
              end

              return M
              EOF

              cat > $out/plugin/cadence.lua << 'EOF'
              require("cadence").setup()
              EOF
            '';
          };

        in {
          packages = {
            default = tree-sitter-cadence;
            grammar = tree-sitter-cadence;
            nvim-plugin = nvim-treesitter-cadence;
          };

          devShells.default = pkgs.mkShell {
            buildInputs = with pkgs; [
              tree-sitter
              nodejs
            ];
          };
        }
      );

      # Overlay (system-independent)
      overlay = final: prev: {
        tree-sitter-cadence = final.stdenv.mkDerivation {
          pname = "tree-sitter-cadence";
          version = "0.1.0";
          src = ./.;
          nativeBuildInputs = with final; [ nodejs tree-sitter gcc ];
          buildPhase = ''
            if [ ! -f src/parser.c ]; then
              tree-sitter generate
            fi
            # Build shared library (include scanner for soft keywords like 'view')
            if [ -f src/scanner.c ]; then
              $CC -shared -fPIC -I./src -o cadence.so src/parser.c src/scanner.c
            else
              $CC -shared -fPIC -I./src -o cadence.so src/parser.c
            fi
          '';
          installPhase = ''
            mkdir -p $out/{parser,queries,lib}
            cp src/parser.c $out/parser/
            cp src/scanner.c $out/parser/ 2>/dev/null || true
            cp -r src/tree_sitter $out/parser/ 2>/dev/null || true
            cp queries/*.scm $out/queries/
            cp grammar.js $out/
            cp cadence.so $out/lib/
          '';
        };
        vimPlugins = prev.vimPlugins // {
          nvim-treesitter-cadence = final.vimUtils.buildVimPlugin {
            pname = "nvim-treesitter-cadence";
            version = "0.1.0";
            src = final.runCommand "nvim-treesitter-cadence-src" {} ''
              mkdir -p $out/{ftdetect,queries/cadence,plugin}
              cat > $out/ftdetect/cadence.lua << 'FTEOF'
              vim.filetype.add({ extension = { cdc = "cadence" } })
              FTEOF
              cp ${final.tree-sitter-cadence}/queries/*.scm $out/queries/cadence/
              cat > $out/plugin/cadence.lua << 'PLUGEOF'
              local ok, parsers = pcall(require, "nvim-treesitter.parsers")
              if ok then
                parsers.get_parser_configs().cadence = {
                  install_info = {
                    url = vim.env.TREE_SITTER_CADENCE_PATH or "",
                    files = { "parser/parser.c", "parser/scanner.c" },
                  },
                  filetype = "cadence",
                }
              end
              PLUGEOF
            '';
          };
        };
      };

    in
      systemIndependent // systemDependent // { overlays.default = overlay; };
}
