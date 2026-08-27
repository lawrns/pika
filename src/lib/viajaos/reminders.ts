export function waMeUrl(args: {
  whatsapp: string;
  agencyName: string;
  amountLabel: string;
  due: string;
  hubUrl: string;
}): string {
  const digits = args.whatsapp.replace(/[^\d]/g, "");
  const text = [
    `Hola, te escribe ${args.agencyName}.`,
    `Tienes un pago pendiente de ${args.amountLabel} con fecha ${args.due}.`,
    `Revisa tu hub: ${args.hubUrl}`,
    "Si ya no quieres recordatorios, respóndenos para darte de baja.",
  ].join(" ");
  return `https://wa.me/${digits}?text=${encodeURIComponent(text)}`;
}
