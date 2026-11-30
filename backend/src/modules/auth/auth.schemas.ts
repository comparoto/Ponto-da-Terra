import { z } from '../../shared/zod';

export const UFS = [
  'AC', 'AL', 'AP', 'AM', 'BA', 'CE', 'DF', 'ES', 'GO', 'MA', 'MT', 'MS', 'MG',
  'PA', 'PB', 'PR', 'PE', 'PI', 'RJ', 'RN', 'RS', 'RO', 'RR', 'SC', 'SP', 'SE', 'TO',
] as const;

const email = z.string().trim().toLowerCase().email().openapi({ example: 'comprador@pontodaterra.com' });

export const cadastroBody = z
  .object({
    nome: z.string().trim().min(2).max(120).openapi({ example: 'Maria da Silva' }),
    email,
    senha: z.string().min(6, 'A senha deve ter no mínimo 6 caracteres').max(72).openapi({ example: 'senha123' }),
    tipo: z.enum(['CONSUMIDOR', 'ARTESAO']).default('CONSUMIDOR'),
    telefone: z.string().trim().max(20).optional(),
    // Obrigatórios para artesão (RN06)
    cidade: z.string().trim().max(80).optional(),
    estado: z.enum(UFS).optional(),
    especialidade: z.string().trim().max(80).optional(),
    /// Registro do aceite dos Termos de Uso e da Política de Privacidade
    aceiteTermos: z.boolean().optional(),
  })
  .superRefine((d, ctx) => {
    if (d.tipo !== 'ARTESAO') return;
    if (!d.cidade || d.cidade.length < 2) ctx.addIssue({ code: 'custom', path: ['cidade'], message: 'Informe a cidade do ateliê' });
    if (!d.estado) ctx.addIssue({ code: 'custom', path: ['estado'], message: 'Informe a UF do ateliê' });
    if (!d.especialidade || d.especialidade.length < 2)
      ctx.addIssue({ code: 'custom', path: ['especialidade'], message: 'Informe sua especialidade artesanal' });
  })
  .openapi('Cadastro');

export const loginBody = z
  .object({
    email,
    senha: z.string().min(1).openapi({ example: 'comprador123' }),
    aceiteTermos: z.boolean().optional(),
    /** Perfil escolhido na tela de login. Se vier e a conta for de outro tipo, o login é recusado (403). */
    perfil: z.enum(['CONSUMIDOR', 'ARTESAO', 'ADMIN']).optional().openapi({ example: 'CONSUMIDOR' }),
  })
  .openapi('Login');

export const atualizarMeBody = z
  .object({
    nome: z.string().trim().min(2).max(120).optional(),
    telefone: z.string().trim().max(20).nullable().optional(),
  })
  .strict()
  .refine(d => Object.keys(d).length > 0, { message: 'Informe ao menos um campo para atualizar' });

export const perfilUsuario = z
  .object({
    id: z.string().uuid(),
    nome: z.string(),
    email: z.string(),
    telefone: z.string().nullable(),
    tipo: z.enum(['ADMIN', 'ARTESAO', 'CONSUMIDOR']),
    status: z.enum(['ATIVO', 'INATIVO', 'SUSPENSO']),
    consumidorId: z.string().nullable(),
    artesaoId: z.string().nullable(),
    termosAceitosEm: z.string().nullable(),
    cadastroArtesao: z.object({ status: z.enum(['PENDENTE', 'APROVADO', 'REJEITADO']), motivo: z.string().nullable() }).nullable(),
    dataCadastro: z.string(),
  })
  .openapi('PerfilUsuario');

export const sessao = z.object({ token: z.string(), usuario: perfilUsuario }).openapi('Sessao');

const novaSenha = z.string().min(6, 'A senha deve ter no mínimo 6 caracteres').max(72).openapi({ example: 'novaSenha123' });

export const alterarSenhaBody = z
  .object({ senhaAtual: z.string().min(1, 'Informe a senha atual'), novaSenha })
  .refine(d => d.senhaAtual !== d.novaSenha, { path: ['novaSenha'], message: 'A nova senha deve ser diferente da atual' })
  .openapi('AlterarSenha');

export const esqueciSenhaBody = z.object({ email }).openapi('EsqueciSenha');

export const redefinirSenhaBody = z.object({ token: z.string().min(20, 'Link inválido'), novaSenha }).openapi('RedefinirSenha');
