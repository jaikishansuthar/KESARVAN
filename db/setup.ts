import { migrate, demo } from "../lib/db";
migrate(demo)
  .then(() => process.exit(0))
  .catch((e) => {
    console.error(e);
    process.exit(1);
  });
