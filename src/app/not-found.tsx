import Link from "next/link";
import { ArrowRight, Compass } from "lucide-react";

export default function NotFound() {
  return (
    <div className="mx-auto flex max-w-xl flex-col items-center px-4 py-24 text-center">
      <span className="metal-brass flex h-12 w-12 items-center justify-center rounded-xl">
        <Compass className="h-6 w-6 text-[#17120a]" />
      </span>
      <p className="mt-6 font-mono text-xs uppercase tracking-[0.26em] text-[#c49d56]">
        Error 404 · Uncharted Coordinate
      </p>
      <h1 className="mt-2 font-serif text-4xl font-semibold text-[#efeae0]">
        Nothing on this shelf.
      </h1>
      <p className="mt-3 text-sm text-[#a6a095]">
        The route you followed does not exist or the duel archive has expired.
      </p>
      <Link
        href="/"
        className="metal-brass mt-7 inline-flex items-center gap-2 rounded-lg px-6 py-2.5 text-sm font-semibold"
      >
        Return to Game Table
        <ArrowRight className="h-4 w-4" />
      </Link>
    </div>
  );
}
