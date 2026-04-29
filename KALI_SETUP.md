# Running SubShield AI on Kali Linux

This application is fully compatible with Kali Linux. Follow these steps to run it locally on your machine.

## Prerequisites

1.  **Node.js & npm**: Install them using apt:
    ```bash
    sudo apt update
    sudo apt install nodejs npm
    ```

2.  **Clone / Download**: Extract the project files into a directory.

## Installation

Navigate to the project root and install dependencies:

```bash
npm install
```

## Configuration

Create a `.env` file in the root and add your API keys:

```env
GEMINI_API_KEY="your_google_ai_studio_api_key"
ALERT_EMAIL="your-alerts@example.com"
SLACK_WEBHOOK_URL="https://hooks.slack.com/services/..."
```

## Running the Application

Start the integrated Express + Vite server:

```bash
npm run dev
```

The application will be available at `http://localhost:3000`.

## Why use this on Kali?

-   **AI Integration**: Combines traditional scanning with Gemini's high-level vulnerability reasoning.
-   **Visual Watchlist**: Keep a live "Dashboard" of your target assets while running CLI tools in the background.
-   **Real-time Alerts**: Get notified via Slack/Email even when you're away from your terminal.
