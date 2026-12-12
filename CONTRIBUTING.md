# LlamaChat development

Target Windows x64. Use the Node, Yarn, Rust and Vulkan toolchain versions pinned in the [Windows workflow](.github/workflows/llamachat-build-windows.yml) and [engine setup](.github/actions/setup-engine-toolchain/action.yml). Run commands from the repository root.

## Source checks

```sh
corepack enable
corepack prepare yarn@4.5.3 --activate
yarn install
yarn build:tauri:plugin:api
yarn build:core
yarn build:extensions
yarn lint
yarn test:core
yarn test:web
yarn test:ext
yarn build:web
```

On Windows, run the download policy test with `cargo test --manifest-path src-tauri/Cargo.toml --lib scope_hugging_face_token_to_original_https_origin` after staging the desktop resources.

## Installer

Run **LlamaChat Windows x64** manually or update `.github/windows-build.txt` once for a batch. Check the installed executable, llamachat-worker.exe and Vulkan DLLs. Verify both a new installation and an upgrade with existing chats and custom assistants.

## Regression checklist

- Import GGUF, send two turns, cancel generation, retry and reopen the conversation.
- Switch Fast and Direct without duplicating the model. Check missing and installed Q6_K.
- Check statistics, copy, English and Russian UI, and manual web search.
- Inspect startup traffic, local generation and Hub downloads separately. Use only a dummy token in tests. Verify redirects, resume and hash validation.
- Keep upstream notices and compatibility keys. Never attach credentials, private chats or local model files to an issue.
