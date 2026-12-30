import { useState } from 'react';
import { createTable, deleteTable, getTables, regenerateTableQr, updateTable } from '../../api/tables';
import ErrorMessage from '../../components/ErrorMessage';
import PageHeading from '../../components/PageHeading';
import { useAction } from '../../hooks/useAction';
import { useFetch } from '../../hooks/useFetch';
import TableCard from './TableCard';

export default function TablesPage() {
  const { data: tables, error, reload } = useFetch(getTables, 'Could not load tables');
  const action = useAction();
  const [name, setName] = useState('');
  const [number, setNumber] = useState('');

  const runAndReload = async (change, fallbackMessage) => {
    const succeeded = await action.run(change, fallbackMessage);
    if (succeeded) reload();
    return succeeded;
  };

  const addTable = async (event) => {
    event.preventDefault();
    if (await runAndReload(() => createTable({ name, number }), 'Could not add table')) {
      setName('');
      setNumber('');
    }
  };

  const toggleActive = (table) => runAndReload(
    () => updateTable(table._id, { active: !table.active, name: table.name, number: table.number }),
    'Could not update table'
  );

  const regenerateQr = (table) => runAndReload(() => regenerateTableQr(table._id), 'Could not regenerate the QR code');

  const removeTable = (table) => {
    if (window.confirm(`Delete ${table.name}?`)) runAndReload(() => deleteTable(table._id), 'Could not delete table');
  };

  return (
    <div className="page">
      <PageHeading eyebrow="Dining area" title="Tables & QR codes" />
      <form className="inline-form" onSubmit={addTable}>
        <input placeholder="Table name" value={name} onChange={(event) => setName(event.target.value)} required />
        <input placeholder="Number" value={number} onChange={(event) => setNumber(event.target.value)} required />
        <button className="primary-button" type="submit">Add table</button>
      </form>
      <ErrorMessage>{action.error || error}</ErrorMessage>
      <div className="card-grid">
        {tables?.map((table) => (
          <TableCard
            key={table._id}
            table={table}
            onRegenerate={regenerateQr}
            onToggleActive={toggleActive}
            onDelete={removeTable}
          />
        ))}
      </div>
    </div>
  );
}
