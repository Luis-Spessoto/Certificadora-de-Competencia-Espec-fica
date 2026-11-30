// Detecta e grava as inconsistências (conflitos e cargas fora da meta).
// É chamada depois de cada importação e quando as reduções de carga mudam.
import { detectarConflitos, formatar } from '../dominio/regras.js';
import type { Repositorio } from '../repositorios/Repositorio.js';
import type { NovaInconsistencia } from '../tipos.js';
import { calcularDocentes, montarAulas, resolverPeriodo } from './consultas.js';

const DIA_POR_EXTENSO: Record<string, string> = {
  Seg: 'segunda-feira',
  Ter: 'terça-feira',
  Qua: 'quarta-feira',
  Qui: 'quinta-feira',
  Sex: 'sexta-feira',
  Sáb: 'sábado',
};

export async function recalcularInconsistencias(repo: Repositorio): Promise<number> {
  const novas: NovaInconsistencia[] = [];
  const anos = await repo.anosDisponiveis();
  const docentes = await repo.listarDocentes();

  for (const ano of anos) {
    const periodo = await resolverPeriodo(repo, { ano });
    const { docente, sala } = detectarConflitos(montarAulas(periodo.turmas, docentes));

    for (const c of docente) {
      const nome = c.a.docenteNomes[c.a.docenteIds.indexOf(c.docenteId)];
      novas.push({
        tipo: 'conflito_horario',
        severidade: 'alta',
        ano,
        semestre: c.a.semestre,
        docenteId: c.docenteId,
        sala: null,
        descricao:
          `${nome} tem aulas sobrepostas na ${DIA_POR_EXTENSO[c.a.dia]}: ` +
          `${c.a.disciplina} (${c.a.inicio}-${c.a.fim}) e ${c.b.disciplina} (${c.b.inicio}-${c.b.fim}).`,
      });
    }

    for (const c of sala) {
      novas.push({
        tipo: 'conflito_sala',
        severidade: 'alta',
        ano,
        semestre: c.a.semestre,
        docenteId: null,
        sala: c.a.sala,
        descricao:
          `Sala ${c.a.sala} usada ao mesmo tempo na ${DIA_POR_EXTENSO[c.a.dia]}: ` +
          `${c.a.disciplina} (${c.a.inicio}-${c.a.fim}) e ${c.b.disciplina} (${c.b.inicio}-${c.b.fim}).`,
      });
    }

    // Cargas fora da meta são avaliadas sobre a média anual do docente.
    for (const d of await calcularDocentes(repo, periodo, docentes)) {
      if (!d.ativo || d.status === 'dentro') continue;
      novas.push({
        tipo: d.status === 'abaixo' ? 'carga_abaixo' : 'carga_acima',
        severidade: d.status === 'abaixo' ? 'media' : 'baixa',
        ano,
        semestre: null,
        docenteId: d.id,
        sala: null,
        descricao: `${d.nome}: ${formatar(d.cargaHoraria)} aulas semanais, meta ${formatar(d.meta)} (${formatar(d.cargaHoraria - d.meta)}).`,
      });
    }
  }

  await repo.substituirInconsistencias(novas);
  return novas.length;
}
