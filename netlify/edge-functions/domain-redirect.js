import { enforceCanonicalDomain } from "./shared-config.js";

export default async function handler(request, context) {
  const redirectResponse = enforceCanonicalDomain(request);
  if (redirectResponse) return redirectResponse;
  return context.next();
}