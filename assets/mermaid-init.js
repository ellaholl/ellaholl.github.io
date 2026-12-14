// Draws ```mermaid blocks as diagrams in the site's colours, and redraws them when the light/dark mode changes.
// Loaded after assets/vendor/mermaid.min.js.
(function () {
  const THEMES = {
    dark: { darkMode: true, background: '#16161A',
    primaryColor: '#232329', primaryTextColor: '#F2F2F0', primaryBorderColor: '#B9A2FF', lineColor: '#A9A9B0',
    secondaryColor: '#1F1A10', secondaryBorderColor: '#FFE27A', secondaryTextColor: '#F2F2F0',
    tertiaryColor: '#16161A', tertiaryBorderColor: '#7EE0C3', tertiaryTextColor: '#F2F2F0',
    clusterBkg: '#121216', clusterBorder: '#34343C', titleColor: '#F2F2F0', edgeLabelBackground: '#16161A',
    actorBkg: '#232329', actorBorder: '#B9A2FF', actorTextColor: '#F2F2F0', signalColor: '#A9A9B0', signalTextColor: '#F2F2F0',
    noteBkgColor: '#FFE27A', noteTextColor: '#3A2E00', noteBorderColor: '#FFE27A',
    pie1: '#B9A2FF', pie2: '#7EE0C3', pie3: '#FFE27A', pie4: '#F4B06A', pie5: '#FFB3C7', pie6: '#7FC8D1',
    pieTitleTextColor: '#F2F2F0', pieSectionTextColor: '#0E0E10', pieLegendTextColor: '#F2F2F0', pieStrokeColor: '#0E0E10' },
    light: { darkMode: false, background: '#FBFAF7',
      primaryColor: '#FFFFFF', primaryTextColor: '#131315', primaryBorderColor: '#6B4FD8', lineColor: '#6F6F78',
      secondaryColor: '#FFF8DB', secondaryBorderColor: '#C9A400', secondaryTextColor: '#131315',
      tertiaryColor: '#F5F4F0', tertiaryBorderColor: '#2FA383', tertiaryTextColor: '#131315',
      clusterBkg: '#F5F4F0', clusterBorder: '#DAD6CE', titleColor: '#131315', edgeLabelBackground: '#FBFAF7',
      actorBkg: '#FFFFFF', actorBorder: '#6B4FD8', actorTextColor: '#131315', signalColor: '#6F6F78', signalTextColor: '#131315',
      noteBkgColor: '#FFE27A', noteTextColor: '#3A2E00', noteBorderColor: '#E0C24A',
      pie1: '#B9A2FF', pie2: '#7EE0C3', pie3: '#FFE27A', pie4: '#F4B06A', pie5: '#FFB3C7', pie6: '#7FC8D1',
      pieTitleTextColor: '#131315', pieSectionTextColor: '#0E0E10', pieLegendTextColor: '#131315', pieStrokeColor: '#FBFAF7' }
  };
  const theme = () => document.documentElement.dataset.theme === 'light' ? 'light' : 'dark';
  function draw() {
    mermaid.initialize({ startOnLoad: false, theme: 'base', securityLevel: 'strict', flowchart: { curve: 'basis', htmlLabels: true },
      themeVariables: { fontFamily: 'Inter, system-ui, sans-serif', fontSize: '15px', ...THEMES[theme()] } });
    const nodes = [...document.querySelectorAll('.mermaid')];
    for (const n of nodes) { n.dataset.src ??= n.textContent; n.removeAttribute('data-processed'); n.textContent = n.dataset.src; }
    if (nodes.length) mermaid.run({ nodes });
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', draw); else draw();
  addEventListener('themechange', draw);
})();
