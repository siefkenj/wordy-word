# The environment the game is built in, locally and in CI (.github/workflows/pages.yml): Node.js 26 on Debian
# bookworm, and vim, set as the editor and as git's editor and merge tool. CI builds in this image too, so a local
# build and CI's match.

FROM node:26-bookworm-slim AS node

FROM mcr.microsoft.com/devcontainers/base:bookworm

# Node.js and npm from the official image
COPY --from=node /usr/local/bin/node /usr/local/bin/node
COPY --from=node /usr/local/lib/node_modules /usr/local/lib/node_modules
RUN ln -s ../lib/node_modules/npm/bin/npm-cli.js /usr/local/bin/npm \
    && ln -s ../lib/node_modules/npm/bin/npx-cli.js /usr/local/bin/npx \
    && node --version && npm --version

RUN apt-get update \
    && apt-get install -y --no-install-recommends vim \
    && rm -rf /var/lib/apt/lists/*

# vim as the editor everywhere: for git (commit messages, rebases), and for merges with `git mergetool`. These are
# system-wide git settings, so a ~/.gitconfig that VS Code copies in from the host still takes precedence.
ENV EDITOR=vim VISUAL=vim
RUN git config --system core.editor vim \
    && git config --system merge.tool vimdiff

# VS Code's Auto Attach debugger injects NODE_OPTIONS (and VSCODE_INSPECTOR_OPTIONS) into terminals, pointing at a
# bootloader.js in an extension folder; once that folder is updated the path goes stale and every node/npm command
# fails ("Cannot find module .../ms-vscode.js-debug/bootloader.js"). Unsetting them at the top of each shell fixes
# that without turning the debugger off.
RUN for rc in /home/vscode/.bashrc /home/vscode/.zshrc /home/vscode/.profile; do \
        if [ -f "$rc" ]; then \
            printf '\n# Drop the stale VS Code Auto Attach debugger injection\nunset NODE_OPTIONS VSCODE_INSPECTOR_OPTIONS\n' >> "$rc"; \
        fi; \
    done
