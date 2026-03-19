import { ethers } from 'ethers';
import { IProtocolAdapter, ProtocolPosition } from './IProtocolAdapter';

// Common tokens on Base
const BASE_TOKENS = [
  { symbol: 'USDC', address: '0x833589fcd6edb6e08f4c7c32d4f71b54bda02913', decimals: 6 },
  { symbol: 'WETH', address: '0x4200000000000000000000000000000000000006', decimals: 18 },
  { symbol: 'cbETH', address: '0x2ae3f1ec7f1f5012cfeab0185bfc7aa3cf0dec22', decimals: 18 },
];

const ERC20_ABI = ["function balanceOf(address owner) view returns (uint256)"];

export class BaseWalletAdapter implements IProtocolAdapter {
  protocolName = 'Base Wallet';
  // Use public RPC or Alchemy/Infura if provided in ENV
  private provider = new ethers.JsonRpcProvider(process.env.BASE_RPC_URL || 'https://mainnet.base.org');

  async getUserPositions(walletAddress: string): Promise<ProtocolPosition[]> {
    const assets = [];
    let totalValueUsd = 0;

    // 1. Fetch native ETH & ERC20 balances in parallel
    const ethPromise = this.provider.getBalance(walletAddress).catch(() => 0n);
    const tokenPromises = BASE_TOKENS.map(token => {
      const contract = new ethers.Contract(token.address, ERC20_ABI, this.provider);
      return contract.balanceOf(walletAddress).catch(() => 0n);
    });

    try {
      const [ethBalance, ...tokenBalances] = await Promise.all([ethPromise, ...tokenPromises]);

      // Process ETH
      if (ethBalance > 0n) {
        const ethPrice = 3000;
        const amountStr = ethers.formatEther(ethBalance);
        const valueUsd = parseFloat(amountStr) * ethPrice;
        totalValueUsd += valueUsd;
        assets.push({ symbol: 'ETH', amount: amountStr, valueUsd });
      }

      // Process ERC20s
      tokenBalances.forEach((balance, idx) => {
        if (balance > 0n) {
          const token = BASE_TOKENS[idx];
          const amountStr = ethers.formatUnits(balance, token.decimals);
          const price = token.symbol.includes('USD') ? 1 : 3000;
          const valueUsd = parseFloat(amountStr) * price;
          totalValueUsd += valueUsd;
          assets.push({ symbol: token.symbol, amount: amountStr, valueUsd });
        }
      });
    } catch (e) {
      console.error('Error fetching balances in BaseWalletAdapter', e);
    }

    if (assets.length === 0) return [];

    return [{
      protocolName: this.protocolName,
      type: 'Wallet',
      valueUsd: totalValueUsd,
      assets
    }];
  }
}
