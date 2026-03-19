import OpenAI from 'openai';

const openai = new OpenAI({
  apiKey: process.env.OPENAI_API_KEY,
});

export const explainPortfolio = async (portfolioData: any) => {
  const prompt = `
    You are an expert DeFi analyst for the Base ecosystem. 
    Analyze the following portfolio data and provide a concise, "very easy to read" explanation for the user.
    Focus on:
    1. Total Value and where the bulk of it is.
    2. Primary protocol exposures (e.g., Uniswap, Aave, Aerodrome).
    3. Notable risks or performance highlights.
    
    Format the output in clean markdown with a friendly, professional tone. Avoid deep technical jargon where a simple explanation will do.
    
    Portfolio Data:
    ${JSON.stringify(portfolioData, null, 2)}
  `;

  try {
    const response = await openai.chat.completions.create({
      model: 'gpt-4o',
      messages: [
        { role: 'system', content: 'You are a helpful DeFi assistant that explains complex on-chain data in simple terms.' },
        { role: 'user', content: prompt }
      ],
      temperature: 0.7,
      max_tokens: 1000,
    });

    return response.choices[0].message.content;
  } catch (error) {
    console.error('OpenAI Error:', error);
    throw new Error('Failed to generate AI insights');
  }
};
