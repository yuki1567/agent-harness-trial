import { parseArgs } from "./args.ts";
import { greet } from "./greet.ts";

try {
  const { name, greeting, suffix, upper, repeat } = parseArgs(
    process.argv.slice(2),
  );
  const line = greet(name, greeting, upper, suffix);
  for (let i = 0; i < repeat; i++) {
    console.log(line);
  }
} catch (error) {
  console.error(error instanceof Error ? error.message : String(error));
  process.exitCode = 1;
}
