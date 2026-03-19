import { AaveAdapter } from './adapters/AaveAdapter';
import * as dotenv from 'dotenv';
dotenv.config();

async function test() {
  const adapter = new AaveAdapter();
  console.log('=== Testing Aave V3 Subgraph Integration (Base) ===');

  // Confirmed real Base Aave user address
  const testAddress = '0x0000000068cf47ffa0d1f5df04fd83590401c5d2';
  console.log(`\nFetching Aave V3 positions for: ${testAddress}`);

  const positions = await adapter.getUserPositions(testAddress);

  if (positions.length === 0) {
    console.log('No active Aave positions found.');
  } else {
    positions.forEach((pos, i) => {
      console.log(`\nPosition ${i + 1}:`);
      console.log(`  Type: ${pos.type}`);
      pos.assets.forEach(a => console.log(`  - ${a.symbol}: ${a.amount}`));
    });
  }
}

test().catch(console.error);
