import { withBase } from './urls.mjs';

const linkAttributes = ['href', 'src', 'poster'];

function rewriteNode(node, base, file) {
  const properties = node.properties ?? {};
  if (node.tagName === 'img' && properties.src && !String(properties.alt ?? '').trim()) {
    file.fail('Markdown images require descriptive alt text', node);
  }

  const links = Object.fromEntries(linkAttributes.flatMap((attribute) => {
    const value = properties[attribute];
    return typeof value === 'string' ? [[attribute, withBase(value, base)]] : [];
  }));

  return {
    ...node,
    ...(node.properties && { properties: {
      ...properties,
      ...links,
      ...(node.tagName === 'img' && { loading: 'lazy', decoding: 'async' }),
    } }),
    ...(node.children && {
      children: node.children.map((child) => rewriteNode(child, base, file)),
    }),
  };
}

export function rehypeSiteLinks(base) {
  return (tree, file) => rewriteNode(tree, base, file);
}
