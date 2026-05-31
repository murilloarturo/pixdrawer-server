declare module "qrcode-terminal" {
  interface GenerateOptions {
    small?: boolean;
  }

  interface QRCodeTerminal {
    generate(text: string): void;
    generate(text: string, callback: (qrCode: string) => void): void;
    generate(text: string, options: GenerateOptions): void;
    generate(
      text: string,
      options: GenerateOptions,
      callback: (qrCode: string) => void,
    ): void;
    setErrorLevel(level: "L" | "M" | "Q" | "H"): void;
  }

  const qrcode: QRCodeTerminal;
  export default qrcode;
}
