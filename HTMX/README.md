# htmx playground

Learn htmx by editing markup in the browser and reading the HTTP requests it sends. It has 11 experiments, each with variations to load and compare.

<table width="100%">
  <tr>
    <th>Use every HTTP verb</th>
    <th>Handle error responses</th>
  </tr>
  <tr>
    <td width="50%">
      <img src="./assets/verbs.png" alt="A book list with its markup, and a log of the PUT request that renamed a book" width="100%" />
    </td>
    <td width="50%">
      <img src="./assets/errors.png" alt="A signup form showing a validation error, and a log of the 422 response" width="100%" />
    </td>
  </tr>
</table>

---

### Installation

Install [Bun](https://bun.sh) first.

macOS and Linux:

```sh
curl -fsSL https://bun.sh/install | bash
```

Windows:

```powershell
powershell -c "irm bun.sh/install.ps1 | iex"
```

Then start the playground from this folder:

```sh
bun install
bun dev
```

Open http://127.0.0.1:3000.

### Development

- [Change the experiments and run the checks](./docs/development.md)
