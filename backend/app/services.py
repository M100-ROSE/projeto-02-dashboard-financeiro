"""Regras de negócio compartilhadas e seed de dados de demonstração."""
from __future__ import annotations

from datetime import date, timedelta

from sqlalchemy import func, select
from sqlalchemy.orm import Session

from .errors import ErroAPI
from .models import Categoria, Meta, Orcamento, Transacao, Usuario
from .security import hash_senha
from .utils import agora_utc, deslocar_mes, mes_atual, validar_mes

DEMO_EMAIL = "demo@financeiro.app"
DEMO_SENHA = "demo1234"
DEMO_NOME = "Usuário Demo"

CATEGORIAS_PADRAO: list[tuple[str, str, str]] = [
    ("Salário", "receita", "#16A34A"),
    ("Freelance", "receita", "#0EA5E9"),
    ("Investimentos", "receita", "#8B5CF6"),
    ("Outras receitas", "receita", "#22C55E"),
    ("Moradia", "despesa", "#EF4444"),
    ("Alimentação", "despesa", "#F97316"),
    ("Transporte", "despesa", "#3B82F6"),
    ("Lazer", "despesa", "#EC4899"),
    ("Saúde", "despesa", "#14B8A6"),
    ("Educação", "despesa", "#6366F1"),
    ("Outras despesas", "despesa", "#64748B"),
]


def criar_categorias_padrao(db: Session, usuario_id: int) -> list[Categoria]:
    agora = agora_utc()
    categorias = [
        Categoria(usuario_id=usuario_id, nome=nome, tipo=tipo, cor=cor, criado_em=agora)
        for nome, tipo, cor in CATEGORIAS_PADRAO
    ]
    db.add_all(categorias)
    db.flush()
    return categorias


def buscar_categoria_do_usuario(db: Session, usuario_id: int, categoria_id: int) -> Categoria:
    categoria = db.get(Categoria, categoria_id)
    if categoria is None or categoria.usuario_id != usuario_id:
        raise ErroAPI(404, "Categoria não encontrada", codigo="categoria_nao_encontrada")
    return categoria


def validar_categoria_para_tipo(db: Session, usuario_id: int, categoria_id: int, tipo: str) -> Categoria:
    categoria = buscar_categoria_do_usuario(db, usuario_id, categoria_id)
    if categoria.tipo != tipo:
        raise ErroAPI(
            400,
            f"A categoria '{categoria.nome}' é do tipo '{categoria.tipo}' e não pode ser usada em transação do tipo '{tipo}'",
            codigo="categoria_tipo_incompativel",
        )
    return categoria


def buscar_transacao_do_usuario(db: Session, usuario_id: int, transacao_id: int) -> Transacao:
    transacao = db.get(Transacao, transacao_id)
    if transacao is None or transacao.usuario_id != usuario_id:
        raise ErroAPI(404, "Transação não encontrada", codigo="transacao_nao_encontrada")
    return transacao


# ---------------------------------------------------------------------------
# Seed
# ---------------------------------------------------------------------------

# (dia, descricao, valor_reais, tipo, nome_categoria)
MOVIMENTOS_MES: list[tuple[int, str, float, str, str]] = [
    (5, "Salário mensal", 4500.00, "receita", "Salário"),
    (15, "Projeto freelance", 850.00, "receita", "Freelance"),
    (20, "Rendimentos de investimentos", 120.50, "receita", "Investimentos"),
    (3, "Aluguel", 1500.00, "despesa", "Moradia"),
    (10, "Conta de luz", 178.35, "despesa", "Moradia"),
    (12, "Internet fibra", 99.90, "despesa", "Moradia"),
    (7, "Supermercado", 612.40, "despesa", "Alimentação"),
    (14, "Almoço fora", 68.90, "despesa", "Alimentação"),
    (25, "Delivery", 84.70, "despesa", "Alimentação"),
    (9, "Combustível / transporte", 310.00, "despesa", "Transporte"),
    (18, "Cinema com pipoca", 92.00, "despesa", "Lazer"),
    (23, "Assinatura de streaming", 55.80, "despesa", "Lazer"),
    (8, "Academia", 129.90, "despesa", "Saúde"),
    (21, "Farmácia", 87.45, "despesa", "Saúde"),
    (22, "Curso online", 119.90, "despesa", "Educação"),
]


def _valor_centavos(reais: float) -> int:
    return int(round(reais * 100))


def seed_demo(db: Session) -> bool:
    """Cria o usuário demo com 2 meses de transações, orçamentos e uma meta. Idempotente."""
    existente = db.scalar(select(Usuario).where(Usuario.email == DEMO_EMAIL))
    if existente is not None:
        return False

    agora = agora_utc()
    usuario = Usuario(nome=DEMO_NOME, email=DEMO_EMAIL, senha_hash=hash_senha(DEMO_SENHA), criado_em=agora)
    db.add(usuario)
    db.flush()

    categorias = {c.nome: c for c in criar_categorias_padrao(db, usuario.id)}

    mes_atual_str = mes_atual()
    for mes in (deslocar_mes(mes_atual_str, -1), mes_atual_str):
        ano, m = map(int, mes.split("-"))
        for dia, descricao, valor, tipo, nome_categoria in MOVIMENTOS_MES:
            # variação leve no mês anterior para o gráfico de evolução ficar realista
            fator = 1.0 if mes == mes_atual_str else 0.92
            if nome_categoria in {"Salário", "Aluguel"}:
                fator = 1.0
            categoria = categorias[nome_categoria]
            db.add(
                Transacao(
                    usuario_id=usuario.id,
                    categoria_id=categoria.id,
                    descricao=descricao,
                    valor_centavos=_valor_centavos(valor * fator),
                    tipo=tipo,
                    data=date(ano, m, dia),
                    pago=True,
                    criado_em=agora,
                    atualizado_em=agora,
                )
            )

    for nome_categoria, limite in (("Alimentação", 900.00), ("Transporte", 400.00), ("Lazer", 250.00)):
        db.add(
            Orcamento(
                usuario_id=usuario.id,
                categoria_id=categorias[nome_categoria].id,
                mes=mes_atual_str,
                limite_centavos=_valor_centavos(limite),
                criado_em=agora,
                atualizado_em=agora,
            )
        )

    db.add(
        Meta(
            usuario_id=usuario.id,
            titulo="Reserva de emergência",
            valor_alvo_centavos=_valor_centavos(10000.00),
            valor_guardado_centavos=_valor_centavos(2500.00),
            prazo=date.today() + timedelta(days=180),
            criado_em=agora,
            atualizado_em=agora,
        )
    )
    db.commit()
    return True


def garantir_seed(db: Session) -> None:
    total = db.scalar(select(func.count()).select_from(Usuario)) or 0
    if total == 0:
        seed_demo(db)


# ---------------------------------------------------------------------------
# Agregações
# ---------------------------------------------------------------------------

def totais_do_periodo(db: Session, usuario_id: int, inicio: date, fim: date | None = None) -> tuple[int, int]:
    """Retorna (receitas_centavos, despesas_centavos) no intervalo [inicio, fim)."""
    stmt = (
        select(Transacao.tipo, func.coalesce(func.sum(Transacao.valor_centavos), 0))
        .where(Transacao.usuario_id == usuario_id, Transacao.data >= inicio)
        .group_by(Transacao.tipo)
    )
    if fim is not None:
        stmt = stmt.where(Transacao.data < fim)
    receitas = despesas = 0
    for tipo, total in db.execute(stmt).all():
        if tipo == "receita":
            receitas = int(total)
        elif tipo == "despesa":
            despesas = int(total)
    return receitas, despesas


def gastos_despesa_por_categoria(db: Session, usuario_id: int, inicio: date, fim: date | None = None) -> list[dict]:
    """Gastos (tipo despesa) agrupados por categoria no intervalo [inicio, fim), maior primeiro."""
    stmt = (
        select(
            Categoria,
            func.coalesce(func.sum(Transacao.valor_centavos), 0).label("total"),
            func.count(Transacao.id).label("quantidade"),
        )
        .join(Transacao, Transacao.categoria_id == Categoria.id)
        .where(
            Transacao.usuario_id == usuario_id,
            Transacao.tipo == "despesa",
            Transacao.data >= inicio,
        )
        .group_by(Categoria.id)
    )
    if fim is not None:
        stmt = stmt.where(Transacao.data < fim)
    stmt = stmt.order_by(func.sum(Transacao.valor_centavos).desc())
    resultado = []
    for categoria, total, quantidade in db.execute(stmt).all():
        resultado.append(
            {
                "categoriaId": categoria.id,
                "categoriaNome": categoria.nome,
                "cor": categoria.cor,
                "totalCentavos": int(total),
                "quantidade": int(quantidade),
            }
        )
    return resultado
