import { parseArgs } from "./args.ts";
import { greet } from "./greet.ts";

const { name, greeting, upper } = parseArgs(process.argv.slice(2));
console.log(greet(name, greeting, upper));
