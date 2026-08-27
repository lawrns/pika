export function payablesEnabled(env: Record<string, string | undefined>): boolean {
  return env.PIKA_SUPPLIER_PAYABLES === "on";
}

export function payoutActionAllowed(env: Record<string, string | undefined>): boolean {
  void env;
  return false;
}

export function reminderAutomationAvailable(env: Record<string, string | undefined>): boolean {
  return Boolean(env.PIKA_WHATSAPP_PROVIDER && env.PIKA_WHATSAPP_TOKEN);
}

export function clabeKeyConfigured(env: Record<string, string | undefined> = process.env): boolean {
  const version = env.PIKA_CLABE_KEY_VERSION;
  if (!version) return false;
  return Boolean(env[`PIKA_CLABE_KEY_${version.toUpperCase()}`]);
}
