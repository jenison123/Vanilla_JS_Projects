# API документация: PokeAPI Battle Lab

Проект использует публичный API [PokeAPI](https://pokeapi.co/), версия v2: [docs](https://pokeapi.co/docs/v2).  
Все запросы в текущей реализации — `GET`.

Базовый URL: `https://pokeapi.co/api/v2`

---

## 1) Список покемонов для панели выбора

| Параметр | Значение |
|----------|----------|
| Метод | `GET` |
| URL | `/pokemon?limit=151&offset=0` |

Полный URL:

```text
https://pokeapi.co/api/v2/pokemon?limit=151&offset=0
```

### Для чего используется

- заполнить `datalist` значениями для полей `pokemonA` и `pokemonB`;
- собрать индекс доступных имен для валидации ввода.

### Поля ответа, используемые в коде

| Поле | Тип | Назначение |
|------|-----|------------|
| `results[].name` | string | имя для выбора |
| `results[].url` | string | присутствует в ответе (в текущем варианте не обязателен) |

---

## 2) Детали покемона для сравнения

| Параметр | Значение |
|----------|----------|
| Метод | `GET` |
| URL | `/pokemon/{name or id}` |

Примеры:

```text
https://pokeapi.co/api/v2/pokemon/pikachu
https://pokeapi.co/api/v2/pokemon/25
```

### Для чего используется

Для каждого выбранного покемона загружаются:
- имя и id;
- типы;
- способности;
- статы;
- изображение.

### Поля ответа, используемые в интерфейсе

| Поле | Тип | Использование |
|------|-----|---------------|
| `id` | number | номер покемона |
| `name` | string | имя в карточке |
| `types[]` | array | чипы типов |
| `abilities[]` | array | список способностей |
| `stats[]` | array | 6 базовых статов |
| `sprites.other["official-artwork"].front_default` | string/null | основной арт |
| `sprites.front_default` | string/null | fallback-картинка |

---

## 3) Нормализация данных

Внутри приложения ответ PokeAPI приводится к виду:

```js
{
  id,
  name,
  canonicalName,
  imageUrl,
  abilities: [],
  types: [],
  stats: { hp, attack, defense, "special-attack", "special-defense", speed }
}
```

---

## 4) Статы для доски сравнения

Сравниваются в фиксированном порядке:

```text
hp
attack
defense
special-attack
special-defense
speed
```

Шкала визуальных баров: `MAX_STAT = 255`.

---

## 5) Ошибки и fallback

- Проверка `response.ok`.
- При ошибке генерируется сообщение формата: `HTTP {status} для {url}`.
- UI показывает состояние `error` и кнопку «Повторить», которая запускает последнее сравнение.

---

## 6) Кэширование

Кэш деталей хранится в объекте:

```js
detailsByName[nameOrId] = normalizedDetails;
```

Если покемон уже сравнивался, повторный запрос к API не выполняется.

---

## 7) Fair use

Приложение делает:
- 1 запрос списка на старте;
- до 2 запросов деталей при сравнении (или меньше при попадании в кэш).

Это снижает нагрузку на публичный API. Рекомендации: [https://pokeapi.co/docs/v2#fairuse](https://pokeapi.co/docs/v2#fairuse).
