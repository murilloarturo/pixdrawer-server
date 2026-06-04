import qrcode from "qrcode-terminal";

export interface PixdrawerAppSetup {
  name: string;
  apiURL: string;
  token: string;
}

export function pixdrawerServerDeepLink(setup: PixdrawerAppSetup): string {
  const components = new URL("pixdrawer://server/add");
  components.searchParams.set("url", setup.apiURL);
  components.searchParams.set("token", setup.token);
  components.searchParams.set("name", setup.name);
  components.searchParams.set("autotest", "1");
  return components.toString();
}

export function pixdrawerServerSetupSummary(setup: PixdrawerAppSetup): string {
  const deepLink = pixdrawerServerDeepLink(setup);
  return [
    "Pixdrawer iPhone setup",
    `Server name: ${setup.name}`,
    `Server API URL: ${setup.apiURL}`,
    `Bearer token: ${setup.token}`,
    `Open in Pixdrawer: ${deepLink}`,
  ].join("\n");
}

export function renderPixdrawerSetupQRCode(setup: PixdrawerAppSetup): string {
  let rendered = "";
  qrcode.setErrorLevel("H");
  qrcode.generate(
    pixdrawerServerDeepLink(setup),
    { small: true },
    (qrCode: string) => {
      rendered = qrCode;
    },
  );
  return rendered;
}

export function defaultServerName(host: string): string {
  return (
    host
      .replace(/\.local$/i, "")
      .replace(/[-_]+/g, " ")
      .trim() || "Pixdrawer Server"
  );
}
