import assert from "node:assert/strict"
import { describe, it } from "node:test"
import { scanToForm, type PartyScan } from "./party-scan"

const blank: PartyScan = {
  documentType: "AUTRE",
  name: "",
  legalForm: "",
  taxId: "",
  rne: "",
  cin: "",
  firstName: "",
  lastName: "",
  birthDate: "",
  address: "",
  governorate: "",
  delegation: "",
  city: "",
  activity: "",
  phone: "",
  notes: "",
}

describe("lecture des pièces", () => {
  it("une CIN remplit le gérant d'un client sans toucher au nom du commerce", () => {
    const values = scanToForm({ ...blank, documentType: "CIN_RECTO", firstName: "Mohamed", lastName: "Trabelsi", cin: "01234567" }, "client")
    assert.deepEqual(values, { cin: "01234567", managerName: "Mohamed Trabelsi" })
  })

  it("une CIN donne le nom d'un fournisseur personne physique et son contact", () => {
    const values = scanToForm({ ...blank, documentType: "CIN_RECTO", firstName: "Ali", lastName: "Ben Salah" }, "fournisseur")
    assert.equal(values.name, "Ali Ben Salah")
    assert.equal(values.contactName, "Ali Ben Salah")
  })

  it("une patente remplit matricule, adresse et localité", () => {
    const values = scanToForm({ ...blank, documentType: "PATENTE", name: "Épicerie El Amen", taxId: "1234567/A/M/000", governorate: "Tozeur", delegation: "Nefta" }, "client")
    assert.equal(values.name, "Épicerie El Amen")
    assert.equal(values.taxId, "1234567/A/M/000")
    assert.equal(values.city, "Nefta")
    assert.equal(values.governorate, "Tozeur")
  })
})
