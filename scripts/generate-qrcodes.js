const QRCode = require("qrcode");
const path = require("path");

const outDir = path.join(__dirname, "..", "public", "qrcodes");

const instruments = ["drums", "bass", "synth", "guitar"];

async function generate() {
  for (const inst of instruments) {
    const url = `https://band.samy-a-dev.partykit.dev/?instrument=${inst}&room=DEMO`;
    const file = path.join(outDir, `${inst}.png`);

    await QRCode.toFile(file, url, {
      width: 512,
      margin: 2,
      color: {
        dark: "#FFFFFFFF", // white modules
        light: "#00000000", // transparent background
      },
      errorCorrectionLevel: "M",
    });

    console.log(`Generated ${inst}.png  ->  ${url}`);
  }
  console.log(`\nAll QR codes saved to ${outDir}`);
}

generate().catch((err) => {
  console.error(err);
  process.exit(1);
});
