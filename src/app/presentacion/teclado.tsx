"use client";

import { useEffect } from "react";

/** Flechas, espacio y AvPág cambian de diapositiva. */
export function Teclado() {
  useEffect(() => {
    const alTeclear = (e: KeyboardEvent) => {
      const sentido = ["ArrowRight", "ArrowDown", "PageDown", " "].includes(e.key) ? 1 : ["ArrowLeft", "ArrowUp", "PageUp"].includes(e.key) ? -1 : 0;
      if (!sentido) return;
      e.preventDefault();
      const laminas = [...document.querySelectorAll<HTMLElement>("[data-lamina]")];
      const actual = laminas.findIndex((l) => Math.abs(l.getBoundingClientRect().top) < window.innerHeight / 2);
      laminas[actual + sentido]?.scrollIntoView();
    };
    window.addEventListener("keydown", alTeclear);
    return () => window.removeEventListener("keydown", alTeclear);
  }, []);
  return null;
}
