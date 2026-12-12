const form = document.querySelector<HTMLFormElement>("#contact-form")!;
const status = document.querySelector<HTMLParagraphElement>("#contact-status")!;
const message = document.querySelector<HTMLTextAreaElement>("#contact-message")!;
const count = document.querySelector<HTMLParagraphElement>("#contact-count")!;
let isSubmitting = false;
const demoOnly = import.meta.env.VITE_SHIFA_DEMO_ONLY === "true";

if (!form || !status || !message || !count)
{
    throw new Error("Contact form is missing required elements");
}

/**
 * setStatus
 * ----------------
 * Renders the current submission result without clearing the visitor's fields.
 *
 * December 8, 2026: Created by Forrest Zhang for Shifa contact form.
 */
function setStatus(text: string, kind: "error" | "success" | "")
{
    status.textContent = text;
    status.dataset.kind = kind;
}

/**
 * updateCount
 * ----------------
 * Keeps the message length hint aligned with the editable textarea.
 *
 * December 8, 2026: Created by Forrest Zhang for Shifa contact form.
 */
function updateCount()
{
    count.textContent = `${message.value.length.toLocaleString("en-CA")} of 2,000 characters`;
}

message.addEventListener("input", updateCount);

const disclosure = document.querySelector<HTMLElement>("[data-contact-demo]");
if (disclosure) disclosure.hidden = !demoOnly;

form.addEventListener("submit", async (event) =>
{
    event.preventDefault();
    if (isSubmitting) return;

    const nameField = form.elements.namedItem("name") as HTMLInputElement;
    const emailField = form.elements.namedItem("email") as HTMLInputElement;
    const messageField = form.elements.namedItem("message") as HTMLTextAreaElement;
    nameField.value = nameField.value.trim();
    emailField.value = emailField.value.trim();
    messageField.value = messageField.value.trim();

    if (!form.reportValidity()) return;

    const name = nameField.value;
    const email = emailField.value;
    const inquiry = messageField.value;
    const submit = form.querySelector<HTMLButtonElement>("button[type=submit]");

    if (!name || !inquiry)
    {
        setStatus("Enter your name, a valid email address, and a message before sending.", "error");
        return;
    }

    if (!submit) return;
    isSubmitting = true;
    submit.disabled = true;
    submit.textContent = "Sending…";
    setStatus("", "");

    if (demoOnly)
    {
        form.reset();
        updateCount();
        setStatus("Demo message received. Nothing was sent to the clinic.", "success");
        isSubmitting = false;
        submit.disabled = false;
        submit.textContent = "Send message";
        return;
    }

    let timeout: number | undefined;
    try
    {
        const controller = new AbortController();
        timeout = window.setTimeout(() => controller.abort(), 10000);
        const response = await fetch("/api/shifa/contact", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ name, email, message: inquiry }),
            signal: controller.signal,
        });
        if (response.status === 201)
        {
            form.reset();
            updateCount();
            setStatus("Your message has been received. Allow up to two business days for a reply.", "success");
            return;
        }
        if (response.status === 429)
        {
            setStatus("Please wait before sending another message.", "error");
            return;
        }
        setStatus("Your message could not be sent. Please try again or call the clinic.", "error");
    }
    catch
    {
        setStatus("Your message could not be sent. Check your connection and try again.", "error");
    }
    finally
    {
        if (timeout !== undefined) window.clearTimeout(timeout);
        isSubmitting = false;
        submit.disabled = false;
        submit.textContent = "Send message";
    }
});
