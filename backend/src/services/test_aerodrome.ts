import { AerodromeAdapter } from './adapters/AerodromeAdapter';
import * as dotenv from 'dotenv';
dotenv.config();

async function test() {
  const adapter = new AerodromeAdapter();
  console.log('=== Testing Aerodrome Subgraph Integration ===');
  
  // Test with a known address that has Aerodrome positions
  const testAddress = '0x3bff14d9834511e78ae8cfec56fa53cbc9edb8b7';
  console.log(`\nFetching positions for: ${testAddress}`);
  
  const positions = await adapter.getUserPositions(testAddress);
  
  if (positions.length === 0) {
    console.log('No active positions found for this address.');
    console.log('Try a different address with known Aerodrome LP positions.');
  } else {
    positions.forEach((pos, i) => {
      console.log(`\nPosition ${i + 1}:`);
      console.log(`  Protocol: ${pos.protocolName}`);
      console.log(`  Type: ${pos.type}`);
      pos.assets.forEach(a => {
        console.log(`  - ${a.symbol}: ${a.amount}`);
      });
    });
  }
}

test().catch(console.error);
