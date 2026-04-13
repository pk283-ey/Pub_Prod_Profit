import { useState, useEffect, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import { DropZone } from '@/components/upload/DropZone';
import { StorageOption } from '@/components/upload/StorageOption';
import { ProgressStepper, Step } from '@/components/upload/ProgressStepper';
import { PreviousSessions } from '@/components/upload/PreviousSessions';
import { parseExcelFile } from '@/lib/excelParser';
import { supabase } from '@/integrations/supabase/client';
import { AlertCircle } from 'lucide-react';

const Index = () => {
  const navigate = useNavigate();
  const [storageMode, setStorageMode] = useState<'session' | 'supabase'>('supabase');
  const [description, setDescription] = useState('');
  const [processing, setProcessing] = useState(false);
  const [steps, setSteps] = useState<Step[]>([]);
  const [validationErrors, setValidationErrors] = useState<string[]>([]);
  const [sessions, setSessions] = useState<any[]>([]);
  const [sessionsLoading, setSessionsLoading] = useState(true);

  useEffect(() => {
    const loadSessions = async () => {
      const { data } = await supabase
        .from('upload_sessions')
        .select('*')
        .order('uploaded_at', { ascending: false })
        .limit(5);
      setSessions(data || []);
      setSessionsLoading(false);
    };
    loadSessions();
  }, []);

  const handleFileSelected = useCallback(async (file: File) => {
    setProcessing(true);
    setValidationErrors([]);
    const newSteps: Step[] = [
      { label: 'Validating file', status: 'active' },
      { label: 'Parsing data', status: 'pending' },
      { label: 'Loading into database', status: 'pending' },
      { label: 'Building dashboard', status: 'pending' },
    ];
    setSteps([...newSteps]);

    try {
      // Step 1: Parse (includes validation)
      const result = await parseExcelFile(file);
      
      if (result.errors.length > 0) {
        newSteps[0] = { label: 'Validating file', status: 'error', detail: 'Missing columns' };
        setSteps([...newSteps]);
        setValidationErrors(result.errors);
        setProcessing(false);
        return;
      }

      newSteps[0] = { label: 'Validating file', status: 'done' };
      newSteps[1] = { label: 'Parsing data', status: 'active', detail: `${result.rowCount.toLocaleString()} rows found` };
      setSteps([...newSteps]);

      // Small delay for UX
      await new Promise(r => setTimeout(r, 300));
      newSteps[1] = { label: 'Parsing data', status: 'done', detail: `${result.rowCount.toLocaleString()} rows parsed` };

      if (storageMode === 'supabase') {
        newSteps[2] = { label: 'Loading into database', status: 'active', detail: 'Starting...' };
        setSteps([...newSteps]);

        // Batch insert
        const BATCH_SIZE = 500;
        for (let i = 0; i < result.records.length; i += BATCH_SIZE) {
          const chunk = result.records.slice(i, i + BATCH_SIZE);
          const { error } = await supabase.from('product_data').insert(chunk as any);
          if (error) throw new Error(`Insert error: ${error.message}`);
          newSteps[2] = {
            label: 'Loading into database',
            status: 'active',
            detail: `Loaded ${Math.min(i + BATCH_SIZE, result.records.length).toLocaleString()} of ${result.rowCount.toLocaleString()} rows...`,
          };
          setSteps([...newSteps]);
        }

        // Save session
        await supabase.from('upload_sessions').insert({
          upload_id: result.uploadId,
          file_name: file.name,
          row_count: result.rowCount,
          description: description || null,
        });

        newSteps[2] = { label: 'Loading into database', status: 'done' };
      } else {
        newSteps[2] = { label: 'Loading into database', status: 'done', detail: 'Session mode — no database write' };
      }

      newSteps[3] = { label: 'Building dashboard', status: 'active' };
      setSteps([...newSteps]);

      // Store data in sessionStorage for session mode (skip if too large)
      if (storageMode === 'session') {
        try {
          const jsonStr = JSON.stringify(result.records);
          if (jsonStr.length < 4_000_000) {
            sessionStorage.setItem('vapm_data', jsonStr);
            sessionStorage.setItem('vapm_upload_id', result.uploadId);
            sessionStorage.setItem('vapm_file_name', file.name);
          } else {
            // Too large for sessionStorage, auto-switch to DB
            console.warn('Data too large for sessionStorage, uploading to database instead');
            const BATCH_SIZE = 500;
            for (let i = 0; i < result.records.length; i += BATCH_SIZE) {
              const chunk = result.records.slice(i, i + BATCH_SIZE);
              const { error } = await supabase.from('product_data').insert(chunk as any);
              if (error) throw new Error(`Insert error: ${error.message}`);
            }
            await supabase.from('upload_sessions').insert({
              upload_id: result.uploadId,
              file_name: file.name,
              row_count: result.rowCount,
              description: description || null,
            });
          }
        } catch (storageErr) {
          console.warn('sessionStorage failed, uploading to database instead');
          const BATCH_SIZE = 500;
          for (let i = 0; i < result.records.length; i += BATCH_SIZE) {
            const chunk = result.records.slice(i, i + BATCH_SIZE);
            const { error } = await supabase.from('product_data').insert(chunk as any);
            if (error) throw new Error(`Insert error: ${error.message}`);
          }
          await supabase.from('upload_sessions').insert({
            upload_id: result.uploadId,
            file_name: file.name,
            row_count: result.rowCount,
            description: description || null,
          });
        }
      }

      await new Promise(r => setTimeout(r, 500));
      navigate(`/dashboard?upload_id=${result.uploadId}&source=${storageMode}&file=${encodeURIComponent(file.name)}`);
    } catch (err: any) {
      const failedIdx = newSteps.findIndex(s => s.status === 'active');
      if (failedIdx >= 0) {
        newSteps[failedIdx] = { ...newSteps[failedIdx], status: 'error', detail: err.message };
      }
      setSteps([...newSteps]);
      setProcessing(false);
    }
  }, [storageMode, description, navigate]);

  const handlePreviousSession = useCallback((uploadId: string) => {
    navigate(`/dashboard?upload_id=${uploadId}&source=supabase`);
  }, [navigate]);

  return (
    <div className="flex min-h-screen items-center justify-center bg-background px-4">
      <div className="w-full max-w-xl space-y-6">
        {/* Header */}
        <div className="text-center">
          <h1 className="text-2xl font-semibold text-foreground">VaPM Product Profitability</h1>
          <p className="mt-1 text-sm text-muted-foreground">Upload your sales & margin data to explore insights</p>
        </div>

        {/* Upload Card */}
        <div className="rounded-xl border border-border bg-card p-6 shadow-sm space-y-5">
          <DropZone onFileSelected={handleFileSelected} disabled={processing} />
          
          {validationErrors.length > 0 && (
            <div className="rounded-md border border-destructive/30 bg-destructive/5 p-4 space-y-1">
              <div className="flex items-center gap-2 text-sm font-medium text-destructive">
                <AlertCircle className="h-4 w-4" />
                Missing mandatory columns:
              </div>
              {validationErrors.map((e, i) => (
                <p key={i} className="text-sm text-destructive/80 pl-6">{e}</p>
              ))}
            </div>
          )}

          {!processing && <StorageOption value={storageMode} onChange={setStorageMode} description={description} onDescriptionChange={setDescription} />}
          
          {processing && <ProgressStepper steps={steps} />}
        </div>

        {/* Previous sessions */}
        <PreviousSessions sessions={sessions} onSelect={handlePreviousSession} loading={sessionsLoading} />
      </div>
    </div>
  );
};

export default Index;
