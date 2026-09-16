import { env } from "cloudflare:workers";
import { ensureCurrentUser, getIdentity } from "../../_lib/access";

type ChatHistoryItem = { role: "user" | "assistant"; text: string };

const maxAttachmentSize = 15 * 1024 * 1024;
const allowedTextTypes = new Set([
  "text/plain",
  "text/markdown",
  "text/csv",
  "application/json",
  "application/rtf",
]);

function encodeBase64(bytes: Uint8Array) {
  let binary = "";
  const chunkSize = 0x8000;
  for (let index = 0; index < bytes.length; index += chunkSize) {
    binary += String.fromCharCode(...bytes.subarray(index, index + chunkSize));
  }
  return btoa(binary);
}

function cleanHistory(value: FormDataEntryValue | null): ChatHistoryItem[] {
  if (typeof value !== "string") return [];
  try {
    const parsed = JSON.parse(value) as unknown;
    if (!Array.isArray(parsed)) return [];
    return parsed
      .filter((item): item is ChatHistoryItem => Boolean(item && typeof item === "object" && "role" in item && "text" in item))
      .filter((item) => (item.role === "user" || item.role === "assistant") && typeof item.text === "string")
      .slice(-8)
      .map((item) => ({ role: item.role, text: item.text.slice(0, 4000) }));
  } catch {
    return [];
  }
}

function outputText(payload: unknown) {
  if (payload && typeof payload === "object" && "output_text" in payload && typeof payload.output_text === "string") {
    return payload.output_text.trim();
  }
  if (!payload || typeof payload !== "object" || !("output" in payload) || !Array.isArray(payload.output)) return "";
  return payload.output
    .flatMap((item) => item && typeof item === "object" && "content" in item && Array.isArray(item.content) ? item.content : [])
    .map((item) => item && typeof item === "object" && "text" in item && typeof item.text === "string" ? item.text : "")
    .filter(Boolean)
    .join("\n")
    .trim();
}

export async function POST(request: Request) {
  const identity = await getIdentity();
  if (!identity) return Response.json({ error: "Sign in required" }, { status: 401 });

  try {
    const { user } = await ensureCurrentUser(identity);
    if (user.status !== "active") return Response.json({ error: "Active account required" }, { status: 403 });

    const form = await request.formData();
    const question = String(form.get("question") || "").trim().slice(0, 4000);
    const history = cleanHistory(form.get("history"));
    const workspace = String(form.get("workspace") || "").trim().slice(0, 3000);
    const attachment = form.get("attachment");
    if (!question && !(attachment instanceof File && attachment.size > 0)) {
      return Response.json({ error: "Write a question or attach a file" }, { status: 400 });
    }
    if (attachment instanceof File && attachment.size > maxAttachmentSize) {
      return Response.json({ error: "Attachments must be 15 MB or smaller" }, { status: 400 });
    }

    const runtime = env as unknown as { DEEPSEEK_API_KEY?: string; DEEPSEEK_MODEL?: string };
    const apiKey = runtime.DEEPSEEK_API_KEY;
    if (!apiKey) return Response.json({ error: "The DeepSeek service is not configured yet" }, { status: 503 });

    const userContent: Array<Record<string, string>> = [{
      type: "input_text",
      text: [
        workspace ? `Current study material:\n${workspace}` : "",
        question || "Please analyze the attached file and explain the important points.",
      ].filter(Boolean).join("\n\n"),
    }];

    if (attachment instanceof File && attachment.size > 0) {
      const mimeType = attachment.type || "application/octet-stream";
      if (mimeType.startsWith("image/")) {
        const dataUrl = `data:${mimeType};base64,${encodeBase64(new Uint8Array(await attachment.arrayBuffer()))}`;
        userContent.push({ type: "input_image", image_url: dataUrl, detail: "auto" });
      } else if (allowedTextTypes.has(mimeType)) {
        const attachedText = await attachment.text();
        userContent.push({ type: "input_text", text: `Attached text file: ${attachment.name}\n\n${attachedText.slice(0, 20000)}` });
      } else {
        return Response.json({ error: "DeepSeek currently supports images and text files here. PDF and Office files need to be converted to text first." }, { status: 400 });
      }
    }

    const response = await fetch("https://api.deepseek.com/responses", {
      method: "POST",
      headers: { Authorization: `Bearer ${apiKey}`, "Content-Type": "application/json" },
      body: JSON.stringify({
        model: runtime.DEEPSEEK_MODEL || "deepseek-flash",
        instructions: "You are Medar, a careful medical study assistant. Explain concepts clearly in the user's language, distinguish facts from uncertainty, and remind the learner to verify clinical decisions with a qualified instructor. Use the supplied study material and attachment as the primary context. Keep answers focused and educational.",
        input: [
          ...history.map((item) => ({ role: item.role, content: item.text })),
          { role: "user", content: userContent },
        ],
        store: false,
        temperature: 0.2,
        max_output_tokens: 700,
      }),
    });

    const payload = await response.json().catch(() => null) as unknown;
    if (!response.ok) {
      console.error("DeepSeek response failed", response.status, payload);
      return Response.json({ error: "DeepSeek could not answer right now" }, { status: 502 });
    }
    const answer = outputText(payload);
    if (!answer) return Response.json({ error: "DeepSeek returned an empty answer" }, { status: 502 });
    return Response.json({ answer });
  } catch (error) {
    console.error("DeepSeek chat failed", error);
    return Response.json({ error: "Could not reach DeepSeek right now" }, { status: 500 });
  }
}
