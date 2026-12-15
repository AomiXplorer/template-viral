import Link from "next/link";

export default function NotFound() {
  return (
    <div className="mx-auto max-w-md py-24 text-center">
      <p className="font-mono text-[0.78rem] text-chalk-mute">404</p>
      <h1 className="mt-2 text-2xl font-bold">That page is not here</h1>
      <p className="mt-2 text-sm text-chalk-dim">
        The template may have been renamed or removed. The catalog is still one click away.
      </p>
      <Link href="/" className="btn-primary mt-6">
        Browse templates
      </Link>
    </div>
  );
}
