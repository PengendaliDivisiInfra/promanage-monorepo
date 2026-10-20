// Inline script untuk set class sebelum hydration.
// Cegah flash-of-wrong-theme (FOUC) saat first paint.
export function ThemeScript() {
  const code = `
    try {
      var stored = localStorage.getItem('promanage-theme');
      var t = (stored === 'light' || stored === 'dark') ? stored
        : (window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light');
      document.documentElement.classList.add(t);
      document.documentElement.style.colorScheme = t;
    } catch(e) {}
  `;
  return <script dangerouslySetInnerHTML={{ __html: code }} />;
}