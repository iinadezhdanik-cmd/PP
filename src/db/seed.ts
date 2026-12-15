import "dotenv/config";
import { ensureSeedData, resetDemoProfile } from "../lib/ensure-seed";

async function main() {
  const shouldReset = process.argv.includes("--reset-demo");
  if (shouldReset) {
    const id = await resetDemoProfile();
    console.log(`Catalog seeded and demo profile reset (user id=${id}).`);
  } else {
    await ensureSeedData();
    console.log("Catalog and demo profile ensured cleanly.");
  }
  process.exit(0);
}

main().catch((err) => {
  console.error("Seed failed:", err);
  process.exit(1);
});
