
import { GoogleGenAI, Type } from "@google/genai";
import { StudyType, Difficulty } from "../types";

const SYSTEM_INSTRUCTION = `
Você é um motor de geração de cronogramas matematicamente preciso.
Sua tarefa é distribuir tópicos de estudo em blocos de tempo respeitando RIGIDAMENTE os dias permitidos.

REGRAS INVIOLÁVEIS:
1. O campo "dayIndex" DEVE ser obrigatoriamente um dos números fornecidos na lista de "ÍNDICES PERMITIDOS".
2. Se o dia 0 (Domingo) não estiver na lista de permitidos, NUNCA retorne dayIndex: 0.
3. Distribua os tópicos sequencialmente: preencha os blocos do primeiro dia permitido, depois o segundo, e assim por diante. Se acabar a semana, pule para a próxima (weekIndex + 1) começando novamente pelo PRIMEIRO dia permitido da lista.
4. Intercale os tipos: Teoria -> Questões -> Revisão.
5. Retorne APENAS o JSON puro.
`;

export const generateSchedule = async (rawInput: string, config: { dailyBlocks: number; blockDuration: number; studyDays: number[] }) => {
  const ai = new GoogleGenAI({ apiKey: process.env.API_KEY });
  
  const dayNames = ['Domingo', 'Segunda', 'Terça', 'Quarta', 'Quinta', 'Sexta', 'Sábado'];
  const activeDaysNames = config.studyDays.map(d => dayNames[d]).join(', ');
  const activeIndices = config.studyDays.join(', ');

  const prompt = `
  Gere um cronograma seguindo estas restrições:
  - ÍNDICES PERMITIDOS (dayIndex): [${activeIndices}]
  - Nomes dos dias correspondentes: ${activeDaysNames}
  - Blocos de estudo por dia: ${config.dailyBlocks}
  
  ATENÇÃO: É terminantemente proibido usar qualquer dayIndex que não esteja na lista [${activeIndices}]. 
  Se um dia não foi selecionado, ele deve ser ignorado como se não existisse no calendário.

  EDITAL PARA PROCESSAR:
  ${rawInput}
  
  Retorne um objeto JSON com a chave "blocks" contendo:
  - subject (string)
  - topic (string)
  - type ('Teoria', 'Questões' ou 'Revisão')
  - dayIndex (número contido EXCLUSIVAMENTE em [${activeIndices}])
  - weekIndex (número começando em 0)
  - blockIndex (número de 0 a ${config.dailyBlocks - 1})
  `;

  try {
    const response = await ai.models.generateContent({
      model: "gemini-3-flash-preview",
      contents: prompt,
      config: {
        systemInstruction: SYSTEM_INSTRUCTION,
        responseMimeType: "application/json",
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            blocks: {
              type: Type.ARRAY,
              items: {
                type: Type.OBJECT,
                properties: {
                  subject: { type: Type.STRING },
                  topic: { type: Type.STRING },
                  type: { type: Type.STRING },
                  dayIndex: { type: Type.NUMBER },
                  weekIndex: { type: Type.NUMBER },
                  blockIndex: { type: Type.NUMBER }
                },
                required: ["subject", "topic", "type", "dayIndex", "weekIndex", "blockIndex"]
              }
            }
          }
        }
      },
    });

    const text = response.text;
    const cleanJson = text.replace(/```json|```/g, "").trim();
    const result = JSON.parse(cleanJson);
    
    // Filtro de segurança extra no lado do cliente: 
    // Remove qualquer bloco que a IA tenha gerado fora dos dias permitidos por engano
    return result.blocks.filter((b: any) => config.studyDays.includes(b.dayIndex));
  } catch (error) {
    console.error("Erro na geração:", error);
    throw error;
  }
};

export const suggestAdjustment = async (failedBlock: any, remainingSchedule: any) => {
  const ai = new GoogleGenAI({ apiKey: process.env.API_KEY });
  const prompt = `O aluno não estudou: ${JSON.stringify(failedBlock)}. Sugira como compensar.`;
  const response = await ai.models.generateContent({
    model: "gemini-3-flash-preview",
    contents: prompt,
  });
  return response.text;
};
