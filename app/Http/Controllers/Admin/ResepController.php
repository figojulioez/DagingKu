<?php

namespace App\Http\Controllers\Admin;

use App\Http\Controllers\Controller;
use Carbon\Carbon;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Inertia\Inertia;
use Inertia\Response;
use Throwable;

class ResepController extends Controller
{
    private function formatRow(object $row): array
    {
        $ingredients = json_decode($row->ingredients ?? '[]', true);
        $instructions = json_decode($row->instructions ?? '[]', true);

        return [
            'id' => 'community-'.$row->id,
            'rawId' => (int) $row->id,
            'title' => (string) $row->title,
            'image' => (string) $row->image,
            'youtubeUrl' => $row->video_url ?: null,
            'category' => $row->category ?: 'Lainnya',
            'area' => $row->area ?: null,
            'cookTime' => $row->cook_time ?: '30 menit',
            'servings' => $row->servings ?: '4',
            'ingredients' => is_array($ingredients) ? $ingredients : [],
            'instructions' => is_array($instructions) ? $instructions : [],
            'authorName' => $row->author_name ?: 'Masyarakat Umum',
            'status' => $row->status ?: 'pending',
            'rejectionReason' => $row->rejection_reason ?: null,
            'reviewedAt' => $row->reviewed_at ? Carbon::parse($row->reviewed_at)->toIso8601String() : null,
            'createdAt' => $row->created_at ? Carbon::parse($row->created_at)->toIso8601String() : null,
        ];
    }

    public function index(Request $request): Response
    {
        $status = $request->string('status')->toString();
        if (!in_array($status, ['pending', 'approved', 'rejected', 'all'], true)) {
            $status = 'pending';
        }

        $search = trim($request->string('search')->toString());
        $recipes = [];
        $counts = ['pending' => 0, 'approved' => 0, 'rejected' => 0, 'total' => 0];
        $apiError = null;

        try {
            $statusRows = DB::table('recipes')
                ->selectRaw("COALESCE(status, 'pending') as status, COUNT(*) as total")
                ->groupBy('status')
                ->get();

            foreach ($statusRows as $item) {
                $total = (int) $item->total;
                $counts['total'] += $total;
                if ($item->status === 'approved') {
                    $counts['approved'] += $total;
                } elseif ($item->status === 'rejected') {
                    $counts['rejected'] += $total;
                } else {
                    $counts['pending'] += $total;
                }
            }

            $query = DB::table('recipes')->orderByDesc('created_at');

            if (in_array($status, ['pending', 'approved', 'rejected'], true)) {
                $query->where('status', $status);
            }

            if ($search !== '') {
                $like = '%'.mb_strtolower($search).'%';
                $query->where(function ($q) use ($like) {
                    $q->whereRaw('LOWER(title) LIKE ?', [$like])
                        ->orWhereRaw("LOWER(COALESCE(author_name, '')) LIKE ?", [$like])
                        ->orWhereRaw("LOWER(COALESCE(category, '')) LIKE ?", [$like]);
                });
            }

            $recipes = $query->get()->map(fn (object $row) => $this->formatRow($row))->all();
        } catch (Throwable $e) {
            $apiError = 'Gagal membaca tabel recipes dari PostgreSQL: '.$e->getMessage();
        }

        return Inertia::render('admin/resep/index', [
            'recipes' => $recipes,
            'counts' => $counts,
            'filters' => [
                'status' => $status,
                'search' => $search,
            ],
            'apiError' => $apiError,
        ]);
    }

    public function approve(int $id): RedirectResponse
    {
        $updated = DB::table('recipes')
            ->where('id', $id)
            ->update([
                'status' => 'approved',
                'rejection_reason' => null,
                'reviewed_at' => now(),
            ]);

        if ($updated === 0) {
            return back()->with('error', 'Resep tidak ditemukan.');
        }

        return back()->with('success', 'Resep disetujui dan sekarang tampil di Aplikasi DagingKu.');
    }

    public function reject(Request $request, int $id): RedirectResponse
    {
        $validated = $request->validate([
            'reason' => ['nullable', 'string', 'max:500'],
        ]);

        $reason = isset($validated['reason']) ? trim($validated['reason']) : null;

        $updated = DB::table('recipes')
            ->where('id', $id)
            ->update([
                'status' => 'rejected',
                'rejection_reason' => $reason !== '' ? $reason : null,
                'reviewed_at' => now(),
            ]);

        if ($updated === 0) {
            return back()->with('error', 'Resep tidak ditemukan.');
        }

        return back()->with('success', 'Resep ditolak dan tidak ditampilkan di aplikasi.');
    }

    public function destroy(int $id): RedirectResponse
    {
        $deleted = DB::table('recipes')->where('id', $id)->delete();

        if ($deleted === 0) {
            return back()->with('error', 'Resep tidak ditemukan.');
        }

        return back()->with('success', 'Resep berhasil dihapus permanen.');
    }
}
