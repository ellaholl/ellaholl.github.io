// Draws ```mermaid blocks as diagrams in the site's colours. Loaded after assets/vendor/mermaid.min.js.
mermaid.initialize({ startOnLoad: true, theme: 'base', securityLevel: 'strict', flowchart: { curve: 'basis', htmlLabels: true },
  themeVariables: { darkMode: true, background: '#16161A', fontFamily: 'Inter, system-ui, sans-serif', fontSize: '15px',
    primaryColor: '#232329', primaryTextColor: '#F2F2F0', primaryBorderColor: '#B9A2FF', lineColor: '#A9A9B0',
    secondaryColor: '#1F1A10', secondaryBorderColor: '#FFE27A', secondaryTextColor: '#F2F2F0',
    tertiaryColor: '#16161A', tertiaryBorderColor: '#7EE0C3', tertiaryTextColor: '#F2F2F0',
    clusterBkg: '#121216', clusterBorder: '#34343C', titleColor: '#F2F2F0', edgeLabelBackground: '#16161A',
    actorBkg: '#232329', actorBorder: '#B9A2FF', actorTextColor: '#F2F2F0', signalColor: '#A9A9B0', signalTextColor: '#F2F2F0',
    noteBkgColor: '#FFE27A', noteTextColor: '#3A2E00', noteBorderColor: '#FFE27A',
    pie1: '#B9A2FF', pie2: '#7EE0C3', pie3: '#FFE27A', pie4: '#F4B06A', pie5: '#FFB3C7', pie6: '#7FC8D1',
    pieTitleTextColor: '#F2F2F0', pieSectionTextColor: '#0E0E10', pieLegendTextColor: '#F2F2F0', pieStrokeColor: '#0E0E10' } });
