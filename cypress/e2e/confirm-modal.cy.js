// Spec 3.1: create only after the user confirms in a modal showing the data.
// Safe on a database with real data: uses a unique name and deletes only what it created.
const API = '/api/employees';
const name = 'Cypress Teste ' + Date.now().toString(36).replace(/\d/g, '');   // names can't contain digits

const removeTestEmployees = () =>
  cy.request(API).its('body').each((emp) => {
    if (emp.name.startsWith('Cypress Teste')) cy.request('DELETE', `${API}/${emp._id}`);
  });

const countByName = () =>
  cy.request(API).its('body').then((list) => list.filter((e) => e.name === name).length);

describe('Create confirmation modal (3.1)', () => {
  beforeEach(() => {
    removeTestEmployees();
    cy.visit('/');
    // No fade: Bootstrap ignores hide()/show() mid-animation, and Cypress acts faster than 300ms
    cy.get('.modal').invoke('removeClass', 'fade');
    cy.get('.btn-new').first().click();
  });
  after(removeTestEmployees);

  it('shows the data, saves nothing on Voltar, saves on Confirmar', () => {
    cy.get('#f-name').type(name);
    cy.get('#f-admission').type('2024-01-10');
    cy.get('#f-dismissal').type('2024-01-19');
    cy.get('#f-start').type('08:00');
    cy.get('#f-end').type('17:30');
    cy.get('#f-periodicity').select('Mensal');
    cy.get('#employeeForm [type="submit"]').click();

    cy.get('#confirmModal').should('be.visible')
      .and('contain', 'Confirmar cadastro?')
      .and('contain', name)
      .and('contain', '10/01/2024')
      .and('contain', '19/01/2024')
      .and('contain', 'Dias trabalhados: 10')
      .and('contain', '08:00')
      .and('contain', '17:30')
      .and('contain', 'Horas por dia: 9h 30min')
      .and('contain', 'Mensal');
    countByName().should('eq', 0);   // not saved before confirming

    // Voltar: back to the filled form, still nothing saved
    cy.get('#confirmModal').contains('button', 'Voltar').click();
    cy.get('#confirmModal').should('not.be.visible');
    cy.get('#employeeModal').should('be.visible');
    cy.get('#f-name').should('have.value', name);
    countByName().should('eq', 0);

    // Submit again and confirm: saved and listed
    cy.get('#employeeForm [type="submit"]').click();
    cy.get('#confirm-save').click();
    cy.get('#confirmModal').should('not.be.visible');
    cy.get('#employees-tbody').should('contain', name);
    countByName().should('eq', 1);
  });

  it('invalid data shows the error in the form and never opens the modal', () => {
    cy.get('#f-name').type(name);
    cy.get('#f-admission').type('2024-01-10');
    cy.get('#f-start').type('18:00');
    cy.get('#f-end').type('17:00');
    cy.get('#f-periodicity').select('Mensal');
    cy.get('#employeeForm [type="submit"]').click();

    cy.get('[data-error-for="workEnd"]').should('contain', 'não pode ser anterior');
    cy.get('#employeeModal').should('be.visible');
    cy.get('#confirmModal').should('not.be.visible');
    countByName().should('eq', 0);
  });
});
