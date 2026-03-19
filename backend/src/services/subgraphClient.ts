import fetch from 'node-fetch';

const GATEWAY_BASE = 'https://gateway.thegraph.com/api';

export async function querySubgraph(subgraphId: string, query: string, variables?: Record<string, any>): Promise<any> {
  const API_KEY = process.env.THEGRAPH_API_KEY || '';
  const url = `${GATEWAY_BASE}/${API_KEY}/subgraphs/id/${subgraphId}`;
  const displayUrl = url.replace(API_KEY, '***');
  console.log(`[Subgraph] Querying: ${displayUrl}`);

  const response = await fetch(url, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({ query, variables }),
  });

  if (!response.ok) {
    throw new Error(`Subgraph HTTP error: ${response.status} ${response.statusText}`);
  }

  const json = await response.json() as any;

  if (json.errors && json.errors.length > 0) {
    console.error(`[Subgraph] Errors:`, json.errors);
    throw new Error(`Subgraph query failed: ${json.errors[0].message}`);
  }

  return json.data;
}
