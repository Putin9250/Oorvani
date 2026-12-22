"use client";
import { useEffect } from "react";

// Shown when a page could not be built, for example while the free server is still waking up.
export default function Error({ error, reset }) {
  useEffect(() => { console.error(error); }, [error]);
  return (
    <main className="oops">
      <a href="/"><img src="/assets/logo.webp" width="139" height="34" alt="Oorvani" /></a>
      <h1>This page did not load.</h1>
      <p>Our server may be starting up. That can take up to a minute. Your bag is safe.</p>
      <p><button className="btn" type="button" onClick={() => reset()}>Try again</button> <a className="btn btn-ghost" href="/">Go to the home page</a></p>
    </main>
  );
}
