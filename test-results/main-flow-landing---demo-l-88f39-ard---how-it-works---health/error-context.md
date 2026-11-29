# Instructions

- Following Playwright test failed.
- Explain why, be concise, respect Playwright best practices.
- Provide a snippet of code with the fix, if possible.

# Test info

- Name: main-flow.spec.ts >> landing -> demo login -> dashboard -> how-it-works -> health
- Location: e2e\main-flow.spec.ts:3:1

# Error details

```
Error: expect(locator).toBeVisible() failed

Locator: getByText('Find what you don\'t know before the exam does.')
Expected: visible
Error: element(s) not found

Call log:
  - Expect "toBeVisible" getByText('Find what you don\'t know before the exam does.') with timeout 5000ms
  - waiting for getByText('Find what you don\'t know before the exam does.')
  - Target page, context or browser has been closed

```

```yaml
- main:
  - link "GapFinder AI":
    - /url: /
  - text: Student Sign In Sign in to access your uploaded materials, diagnostic quizzes, and revision plan.
  - paragraph: "Demo Credentials (for reviewers):"
  - paragraph:
    - text: "Email:"
    - code: demo@gapfinder.ai
  - paragraph:
    - text: "Password:"
    - code: demo1234
  - button "Fill Demo Credentials"
  - text: Email
  - textbox "Email":
    - /placeholder: demo@gapfinder.ai
  - text: Password
  - textbox "Password":
    - /placeholder: ••••••••
  - button "Sign In"
  - button "Need a new account? Register here"
- alert
```

```
Error: browserContext.close: Target page, context or browser has been closed
```