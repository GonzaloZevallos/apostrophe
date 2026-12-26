---
status: accepted
date: 2026-12-25
summary: "El análisis estático de seguridad es Semgrep y no CodeQL: `scripts/security/install.sh` instala una versión exacta desde su propio lock y baja las reglas de `semgrep/semgrep-rules` en un commit fijo, solo los directorios `security` de Python, `cryptography`, SQLAlchemy, FastAPI, JavaScript, navegador, TypeScript y React. La licencia de las reglas no permite distribuirlas, así que ninguna entra al repositorio. El costo es un análisis entre archivos más débil"
---

# Semgrep, con las reglas bajadas en un commit fijo

GH-2116 (parte 1 de GH-1973). El instalador de seguridad deja Semgrep y sus reglas junto a gitleaks. Todavía nada
corre Semgrep: las partes siguientes agregan el módulo que lo corre y lo conectan a `python -m scripts.security.scan`,
y suman a este ADR.

## Por qué Semgrep y no CodeQL

- CodeQL necesita el permiso `security-events: write`.
- CodeQL no hace fallar un job solo porque levantó una alerta.
- Es poco probable que CodeQL termine en menos de 3 minutos.

## Qué se instala

1. **Semgrep**, una versión exacta, en `scripts/security/tools/semgrep/`. Es un proyecto de uv aparte, con su
   `uv.lock`, que no es un paquete ni forma parte del proyecto raíz: sus dependencias no se mezclan con las del
   producto. `uv sync --locked` instala exactamente el lock y falla si `pyproject.toml` cambió sin él.
2. **Las reglas**, de `semgrep/semgrep-rules` en un solo commit de 40 caracteres, pedido por ese ID y nunca por una
   rama o un tag. Así el resultado de un escaneo no cambia sin un diff en este repositorio.
3. **Solo lo que nombra la lista** `RULE_DIRECTORIES` de `install.sh`, con las rutas relativas del origen, sin las
   muestras de prueba y con las reglas `audit`: `python/lang`, `python/cryptography`, `python/sqlalchemy`,
   `python/fastapi`, `javascript/lang`, `javascript/browser`, `typescript/lang` y `typescript/react`, cada uno en su
   subdirectorio `security`. Un directorio de la lista que no existe, o no tiene reglas, hace fallar la instalación.

## La licencia de las reglas

El archivo `LICENSE` del commit fijado (`bcee624f7732fd29d7fea9a3256a4aa9d3a9bbe3`) dice que rige la Semgrep Rules
License v1.0 y remite a <https://semgrep.dev/legal/rules-license> (texto actualizado el 2024-12-13). Ese texto:

- permite usar las reglas solo para los fines internos del negocio propio;
- no permite distribuirlas ni ofrecerlas a otros como servicio;
- exige conservar los avisos de licencia y de copyright en toda copia.

Este repositorio es público, así que tener las reglas adentro sería distribuirlas. Por eso no entra ninguna regla ni
muestra: el instalador las baja cada vez, en la máquina que las va a usar, y quien conecte el escaneo no debe
publicar el directorio instalado.

## El costo

El análisis entre archivos de Semgrep es más débil que el de CodeQL: un flujo que entra por un archivo y llega a
un uso peligroso en otro puede no verse.

## Lo que queda afuera

Quedan afuera los frameworks y bibliotecas que el producto no usa, entre ellos Django, Flask, Pyramid, Jinja2,
`requests` y boto3 en Python; Express, Vue, jQuery y Sequelize en JavaScript; Angular y NestJS en TypeScript.
También quedan afuera las reglas de otros lenguajes y las genéricas. **Sumar un framework es agregar su directorio a
`RULE_DIRECTORIES`.**

## Consecuencias

- Instalar pide red hacia GitHub y PyPI. Si las reglas no bajan después de tres intentos, el instalador lo marca
  como falla de infraestructura de CI.
- Las versiones no se actualizan solas. Para subirlas, la cabecera de `install.sh` dice qué cambiar.
