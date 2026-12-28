import type { AppProps } from "next/app";
import "../frontend/style.css";
export default function Aurum({ Component, pageProps }: AppProps) {
  return <Component {...pageProps} />;
}
