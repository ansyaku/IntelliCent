import { Link } from 'react-router-dom';
import { Empty, PageHead } from '../../components/ui.jsx';

export default function Derived() {
  return (
    <div className="container page">
      <PageHead title="Derived datasets" sub="Dataset hasil kueri, berikut kueri dan versi sumber yang membentuknya." />
      <Empty icon="create" title="Belum ada dataset turunan" action={<Link className="btn primary" to="/create">Buka SQL Studio</Link>}>
        Setiap dataset turunan mencatat kueri (berversi) dan versi dataset sumbernya, sehingga bisa dijalankan ulang otomatis saat ada data baru.
      </Empty>
    </div>
  );
}
