# API Keys Setup Guide

Your current API keys have exceeded their quotas. Here's how to get new working API keys:

## Option 1: Google Gemini API (Recommended - FREE)

Google Gemini offers a generous free tier that's perfect for development and testing.

### Steps to Get Gemini API Key:

1. **Visit Google AI Studio**
   - Go to: https://aistudio.google.com/app/apikey

2. **Sign in with Google Account**
   - Use your Google account to sign in

3. **Create API Key**
   - Click "Get API Key" or "Create API Key"
   - Copy the generated API key

4. **Update Your .env File**
   - Open `backend/.env`
   - Replace the `GEMINI_API_KEY` value with your new key:
   ```
   GEMINI_API_KEY=your_new_gemini_api_key_here
   ```

5. **Restart the Server**
   - The server will automatically pick up the new key

### Gemini Free Tier Limits:
- ✅ 15 requests per minute
- ✅ 1,500 requests per day
- ✅ 1 million tokens per minute
- ✅ No credit card required

---

## Option 2: OpenAI API (Paid)

OpenAI requires a paid account with credits.

### Steps to Get OpenAI API Key:

1. **Visit OpenAI Platform**
   - Go to: https://platform.openai.com/api-keys

2. **Sign Up / Sign In**
   - Create an account or sign in

3. **Add Billing Information**
   - Go to: https://platform.openai.com/account/billing
   - Add a payment method
   - Add credits (minimum $5)

4. **Create API Key**
   - Go to API Keys section
   - Click "Create new secret key"
   - Copy the key (you won't see it again!)

5. **Update Your .env File**
   - Open `backend/.env`
   - Replace the `OPENAI_API_KEY` value:
   ```
   OPENAI_API_KEY=sk-proj-your_new_openai_key_here
   ```

### OpenAI Pricing:
- GPT-4o-mini: $0.150 per 1M input tokens, $0.600 per 1M output tokens
- GPT-4o: $2.50 per 1M input tokens, $10.00 per 1M output tokens

---

## Option 3: Use Alternative Free AI APIs

### Groq (Fast & Free)

1. Visit: https://console.groq.com/
2. Sign up and get API key
3. Update your `.env`:
   ```
   OPENAI_API_KEY=your_groq_api_key
   OPENAI_BASE_URL=https://api.groq.com/openai/v1
   ```

### Together AI (Free Tier Available)

1. Visit: https://api.together.xyz/
2. Sign up and get API key
3. Update your `.env`:
   ```
   OPENAI_API_KEY=your_together_api_key
   OPENAI_BASE_URL=https://api.together.xyz/v1
   ```

---

## Quick Fix: Use Gemini (Easiest)

**I recommend using Google Gemini** because:
- ✅ Completely FREE
- ✅ No credit card required
- ✅ Generous rate limits
- ✅ High-quality responses
- ✅ Fast setup (2 minutes)

Just follow Option 1 above!

---

## After Getting New Keys

1. Update `backend/.env` with your new API key(s)
2. Restart the development server
3. Test the chatbot - you should get real AI responses!

## Current Issue

Your current keys show these errors:
- **Gemini**: `429 Too Many Requests` - Rate limit exceeded
- **OpenAI**: `429 Quota exceeded` - Need to add billing credits

Both need to be refreshed or replaced with new keys.
