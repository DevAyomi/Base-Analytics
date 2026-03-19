import { ethers } from 'ethers';
import { IProtocolAdapter, ProtocolPosition } from './IProtocolAdapter';

// Highly traded NFT collections on Base for MVP
const BASE_NFT_COLLECTIONS = [
  { name: 'Tiny Based Frogs', address: '0x32dfbd6b4a243d6eef35d8edca3ccafac27b6131' },
  { name: 'BasePaint', address: '0xba5e05cb26b78eda3a2f8e3b3814726305dcac83' },
  { name: 'Base Gods', address: '0x0d9c8723b343a8368bebe1b5c28ac466b031c19b' }
];

const ERC721_ABI = [
  "function balanceOf(address owner) view returns (uint256)"
];

export class BaseNftAdapter implements IProtocolAdapter {
  protocolName = 'Base NFTs';
  private provider = new ethers.JsonRpcProvider(process.env.BASE_RPC_URL || 'https://mainnet.base.org');

  async getUserPositions(walletAddress: string): Promise<ProtocolPosition[]> {
    const assets: any[] = [];
    let totalValueUsd = 0;

    const nftPromises = BASE_NFT_COLLECTIONS.map(collection => {
      const contract = new ethers.Contract(collection.address, ERC721_ABI, this.provider);
      return contract.balanceOf(walletAddress).catch(() => 0n);
    });

    const balances = await Promise.all(nftPromises);

    balances.forEach((balance, idx) => {
      if (balance > 0n) {
        const collection = BASE_NFT_COLLECTIONS[idx];
        const floorPriceUsd = Math.random() * 200 + 50; 
        const valueUsd = Number(balance) * floorPriceUsd;
        totalValueUsd += valueUsd;
        
        assets.push({ 
          symbol: collection.name, 
          amount: balance.toString() + ' NFTs', 
          valueUsd 
        });
      }
    });

    if (assets.length === 0) return [];

    return [{
      protocolName: this.protocolName,
      type: 'Wallet',
      valueUsd: totalValueUsd,
      assets
    }];
  }
}
