# LlamaChat

<img src="web-app/public/images/llamachat-logo.png" width="104" alt="LlamaChat">

**Windows x64 · GGUF · llama.cpp · Vulkan**

LlamaChat runs local language models on Windows. The installer includes the inference engine and its worker. Model files are separate. A standalone llama-server and a Local API Server are unnecessary for desktop chat.

## Установка и первый запуск

1. Откройте [сборки Windows](https://github.com/vps-installer/LlamaChat/actions/workflows/llamachat-build-windows.yml) и выберите успешную сборку ветки `llamachat`. Для скачивания артефакта GitHub Actions нужен вход в GitHub.
2. Скачайте `windows-x64-vulkan-installer`, распакуйте архив и запустите установщик. Сборка не подписана. Сверьте SHA-256 файла с выводом шага Verify Windows package. В PowerShell используйте `Get-FileHash .\имя-файла.exe -Algorithm SHA256`.
3. Нажмите **Import GGUF** и выберите локальную модель. В Hub можно указать URL Hugging Face или идентификатор вида `автор/репозиторий`.
4. В **Settings → Assistants** выберите профиль. Отправьте сообщение. Нажатие на скорость под ответом открывает статистику и кнопку копирования.

| Профиль | Gemma 4 E4B | Рассуждения по умолчанию |
| --- | --- | --- |
| Fast | Q4_0 / QAT | Включены |
| Direct | Тот же GGUF, что у Fast | Выключены |
| Precision Q6 | Q6_K | Включены |

Профили используют контекст 8192 и ограничение ответа 4096 токенов. Установите нужный GGUF до выбора профиля. При обновлении сохраняйте каталог данных, включая пользовательские файлы моделей. По умолчанию он находится в `%APPDATA%\LlamaChat\data`.

## Локальная память и голос

- **Память** открывается кнопкой закладки рядом с полем ввода. Здесь можно добавить, изменить или удалить заметку. Закладка под сообщением сохраняет его как заметку. Обычный чат со встроенным llama.cpp подставляет свежие заметки в пределах 2048 символов.
- **Микрофон** записывает до 30 секунд. Повторное нажатие завершает запись. Встроенный Whisper распознаёт речь на компьютере и вставляет текст в поле ввода. Для записи потребуется разрешение Windows на доступ к микрофону.
- **Динамик** под готовым ответом читает текст с помощью установленного локального голоса Windows. Для русского текста добавьте русский голос, если его ещё нет. Сетевые голоса не используются.

## English quick start

Download the installer artifact from a successful [Windows build](https://github.com/vps-installer/LlamaChat/actions/workflows/llamachat-build-windows.yml). Sign in to GitHub to download artifacts. Extract the archive and verify the unsigned installer's SHA-256 against the build log. Install, choose **Import GGUF**, then select a local file and start a chat. Fast and Direct share the same Gemma 4 E4B Q4_0 / QAT model. Precision requires Q6_K. Click the generation speed to inspect and copy response statistics.

## Network and data

Local generation uses the bundled engine. Hugging Face downloads, web search, integrations and remote providers can use the network. The desktop build disables the upstream model catalog and automatic updates. Keep copies of your models and chat data before upgrading.

## Development and attribution

See [build and test notes](CONTRIBUTING.md) and [report an issue](https://github.com/vps-installer/LlamaChat/issues/new).

LlamaChat is a modified Windows desktop fork of [Jan](https://github.com/menloresearch/jan) by Menlo Research. Changes include Windows packaging, local model profiles, response statistics, download routing and branding. See [LICENSE](LICENSE) for the original copyright notice and Apache License 2.0 terms.
