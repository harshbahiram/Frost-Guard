import { configOk } from "./model";
const env = import.meta.env;
const base = (env.VITE_API_URL || "").replace(/\/$/, "");
const userPoolId = env.VITE_USER_POOL_ID || "",
  userPoolClientId = env.VITE_USER_POOL_CLIENT_ID || "";
export const live = configOk(base, userPoolId, userPoolClientId);
async function setup() {
  if (!live) throw Error("Check your SAM settings.");
  const { Amplify } = await import("aws-amplify");
  Amplify.configure({ Auth: { Cognito: { userPoolId, userPoolClientId } } });
  return import("aws-amplify/auth");
}
let sdk: ReturnType<typeof setup> | undefined;
export function auth() {
  return (sdk ??= setup());
}
export class Failed extends Error {
  status: number;
  constructor(status: number) {
    super("HTTP " + status);
    this.status = status;
  }
}
export async function request<T>(
  path: string,
  body?: unknown,
  method?: string,
): Promise<T> {
  const headers = new Headers();
  const token = (await (await auth()).fetchAuthSession()).tokens?.accessToken;
  if (!token) throw new Failed(401);
  headers.set("Authorization", "Bearer " + token.toString());
  if (body !== undefined) headers.set("Content-Type", "application/json");
  const response = await fetch(base + path, {
    headers,
    method: method ?? (body === undefined ? "GET" : "POST"),
    body: body === undefined ? undefined : JSON.stringify(body),
    signal: AbortSignal.timeout(35000),
    cache: "no-store",
    redirect: "error",
  });
  if (!response.ok) throw new Failed(response.status);
  return response.json();
}
