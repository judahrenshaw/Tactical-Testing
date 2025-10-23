

'use client';

import { PageHeader } from '@/components/page-header';
import { Button } from '@/components/ui/button';
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@/components/ui/card';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from '@/components/ui/dialog';
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from '@/components/ui/alert-dialog';
import { FileUp, MoreHorizontal, Upload, Scale } from 'lucide-react';
import type { Test, TestSection, User, ScaleChart, ScaleMapping } from '@/app/lib/types';
import { Badge } from '@/components/ui/badge';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { useState, useRef, ChangeEvent } from 'react';
import { useAuth } from '@/contexts/auth-context';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { useToast } from '@/hooks/use-toast';
import { useTests } from '@/hooks/use-tests';
import { Skeleton } from '@/components/ui/skeleton';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { useScaleCharts } from '@/hooks/use-scale-charts';

function ImportScaleChartDialog({
    open,
    onOpenChange,
    onImport,
  }: {
    open: boolean;
    onOpenChange: (open: boolean) => void;
    onImport: (charts: Omit<ScaleChart, 'id'>[]) => void;
  }) {
    const { toast } = useToast();
    const [chartType, setChartType] = useState<'old' | 'new' | ''>('');
    const [files, setFiles] = useState<FileList | null>(null);
    const [isParsing, setIsParsing] = useState(false);
  
    const parseScaleChartCSV = (csvText: string, type: 'old' | 'new'): { charts: Omit<ScaleChart, 'id'>[], reason: string } => {
        const lines = csvText.trim().split(/\r\n|\n/);
        if (lines.length < 2) return { charts: [], reason: "File is empty or contains only a header." };

        const headerSynonyms: Record<string, 'sectionName' | 'rawScore' | 'scaledScore'> = {
            'section': 'sectionName', 'section_name': 'sectionName',
            'raw': 'rawScore', 'raw_score': 'rawScore',
            'scaled': 'scaledScore', 'scaled_score': 'scaledScore',
        };
        
        const originalHeaders = lines[0].split(',').map(h => h.trim().replace(/"/g, ''));
        const headerMap: Record<string, number> = {};
        originalHeaders.forEach((header, index) => {
            const normalizedHeader = header.toLowerCase().replace(/ /g, '_');
            const canonicalName = headerSynonyms[normalizedHeader];
            if (canonicalName) {
                headerMap[canonicalName] = index;
            }
        });
        
        const requiredHeaders = ['sectionName', 'rawScore', 'scaledScore'];
        const missingHeaders = requiredHeaders.filter(h => headerMap[h] === undefined);
        if (missingHeaders.length > 0) {
            return { charts: [], reason: `CSV is missing required headers for scale charts: ${missingHeaders.join(', ')}.` };
        }

        const chartsMap = new Map<string, Omit<ScaleChart, 'id'>>();

        for (let i = 1; i < lines.length; i++) {
            const line = lines[i].trim();
            if (!line) continue;
            
            const data = line.split(',').map(d => d.trim().replace(/"/g, ''));

            const sectionName = data[headerMap.sectionName];

            // Handle ranges in raw score, e.g., "74-75"
            const rawScoreParts = data[headerMap.rawScore].split('-').map(s => parseInt(s.trim(), 10));
            const scaledScore = parseInt(data[headerMap.scaledScore], 10);
            
            if (!sectionName || rawScoreParts.some(isNaN) || isNaN(scaledScore)) {
                console.warn(`Skipping invalid line in scale chart CSV: ${line}`);
                continue; // Skip rows with invalid data
            }

            const startRaw = rawScoreParts[0];
            const endRaw = rawScoreParts.length > 1 ? rawScoreParts[1] : startRaw;

            for (let raw = startRaw; raw <= endRaw; raw++) {
                const mapKey = `${type}_${sectionName}`;
                if (!chartsMap.has(mapKey)) {
                    chartsMap.set(mapKey, {
                        type: type,
                        sectionName: sectionName,
                        scale: [],
                    });
                }
                chartsMap.get(mapKey)!.scale.push({ raw: raw, scaled: scaledScore });
            }
        }
        return { charts: Array.from(chartsMap.values()), reason: '' };
    };

    const handleImport = async () => {
        if (!files || files.length === 0 || !chartType) {
            toast({ variant: 'destructive', title: 'Import Failed', description: 'Please select a chart type and at least one CSV file.' });
            return;
        }
        setIsParsing(true);
        let allCharts: Omit<ScaleChart, 'id'>[] = [];

        for (const file of Array.from(files)) {
            try {
                const text = await file.text();
                const { charts, reason } = parseScaleChartCSV(text, chartType);
                if (charts.length > 0) {
                    allCharts.push(...charts);
                } else if (reason) {
                    toast({ variant: 'destructive', title: `Import Failed for ${file.name}`, description: reason });
                }
            } catch (error) {
                toast({ variant: 'destructive', title: `Import Failed for ${file.name}`, description: 'Could not parse the scale chart CSV.' });
            }
        }
        
        if (allCharts.length > 0) {
            onImport(allCharts);
            toast({ title: 'Import Successful', description: `${allCharts.length} scale chart types from ${files.length} file(s) processed.` });
            onOpenChange(false);
            setFiles(null);
            setChartType('');
        } else {
             toast({ variant: 'destructive', title: 'Import Failed', description: 'No valid scale chart data found in the selected files.' });
        }
        setIsParsing(false);
    };

    return (
        <Dialog open={open} onOpenChange={onOpenChange}>
            <DialogContent>
                <DialogHeader>
                    <DialogTitle>Import Scale Charts</DialogTitle>
                    <DialogDescription>
                        Select the type of chart (e.g., old or new) and upload CSV files with `section`, `raw_score`, and `scaled_score` columns.
                    </DialogDescription>
                </DialogHeader>
                <div className="grid gap-4 py-4">
                    <div className="grid gap-2">
                        <Label htmlFor="chart-type">Chart Type</Label>
                         <Select value={chartType} onValueChange={(value: 'old' | 'new' | '') => setChartType(value)}>
                            <SelectTrigger id="chart-type">
                                <SelectValue placeholder="Select chart type..." />
                            </SelectTrigger>
                            <SelectContent>
                                <SelectItem value="old">Old Tests</SelectItem>
                                <SelectItem value="new">New Tests</SelectItem>
                            </SelectContent>
                        </Select>
                    </div>
                    <div className="grid gap-2">
                        <Label htmlFor="scale-chart-file">Scale Chart CSV File(s)</Label>
                        <Input id="scale-chart-file" type="file" accept=".csv" multiple onChange={(e) => setFiles(e.target.files)} />
                    </div>
                </div>
                <DialogFooter>
                    <Button variant="ghost" onClick={() => onOpenChange(false)}>Cancel</Button>
                    <Button onClick={handleImport} disabled={!files || !chartType || isParsing}>
                        {isParsing ? 'Parsing...' : 'Import Charts'}
                        <Upload className="ml-2 h-4 w-4" />
                    </Button>
                </DialogFooter>
            </DialogContent>
        </Dialog>
    );
}

function ImportTestDialog({
  open,
  onOpenChange,
  onImport,
  existingTests,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onImport: (tests: (Omit<Test, 'id'> & { id?: string })[]) => void;
  existingTests: Test[];
}) {
  const { toast, toasts } = useToast();
  const [files, setFiles] = useState<FileList | null>(null);
  const [isParsing, setIsParsing] = useState(false);

  const parseCSV = (
    csvText: string,
    batchTests: Map<string, (Omit<Test, 'id'> & { id?: string })>
  ): {
    testsMap: Map<string, (Omit<Test, 'id'> & { id?: string })>;
    skippedRows: number;
    reason: string;
  } => {
    const lines = csvText.trim().split(/\r\n|\n/);
    if (lines.length < 2)
      return { testsMap: batchTests, skippedRows: 0, reason: 'File is empty or contains only a header.' };
  
    const headerSynonyms: Record<string, keyof Test | keyof TestSection | 'correctAnswer' | 'rowType'> = {
        'bookid': 'bookId', 'book_id': 'bookId',
        'testid': 'bookId', 'test_id': 'bookId',
        'testnumber': 'testNumber', 'test_number': 'testNumber',
        'version': 'version',
        'section': 'name',
        'timeinminutes': 'timeInMinutes', 'sectiontime': 'timeInMinutes', 'section_time': 'timeInMinutes',
        'correctanswer': 'correctAnswer', 'correct_answer': 'correctAnswer', 'answer': 'correctAnswer', 'label': 'correctAnswer',
        'scalecharttype': 'scaleChartType', 'scale_chart_type': 'scaleChartType', 'chart_type': 'scaleChartType',
        'row_type': 'rowType', 'rowtype': 'rowType',
    };

    const originalHeaders = lines[0].split(',').map(h => h.trim().replace(/"/g, '').toLowerCase());
    const headerMap: Partial<Record<keyof Test | keyof TestSection | 'correctAnswer' | 'rowType', number>> = {};
    
    originalHeaders.forEach((header, index) => {
        const normalizedHeader = header.replace(/ /g, '_');
        const canonicalName = headerSynonyms[normalizedHeader];
        if (canonicalName) {
            headerMap[canonicalName] = index;
        }
    });

    const requiredCanonicalHeaders: (keyof typeof headerMap)[] = ['bookId', 'testNumber', 'name'];
    const missingHeaders = requiredCanonicalHeaders.filter(h => headerMap[h] === undefined);

    if (missingHeaders.length > 0) {
        const reason = `CSV is missing required headers for tests/keys. Could not find a column for: ${missingHeaders.join(', ')}.`;
        return { testsMap: batchTests, skippedRows: lines.length - 1, reason };
    }
    
    let skippedRowCount = 0;
    let skipReason = '';

    const sectionsInCsv = new Set<string>();
     for (let i = 1; i < lines.length; i++) {
        const line = lines[i].trim();
        if (!line) continue;
        const data = line.split(',').map(d => d.trim().replace(/"/g, ''));
        const bookId = data[headerMap.bookId!];
        const testNumberStr = data[headerMap.testNumber!];
        const sectionName = data[headerMap.name!];
        if (bookId && testNumberStr && sectionName) {
            sectionsInCsv.add(`${bookId}_${testNumberStr}_${sectionName.toLowerCase()}`);
        }
     }

    for (let i = 1; i < lines.length; i++) {
        const line = lines[i].trim();
        if (!line) {
            skippedRowCount++;
            skipReason = 'Empty line found.';
            continue;
        };
        const data = line.split(',').map(d => d.trim().replace(/"/g, ''));

        const bookId = data[headerMap.bookId!];
        const testNumberStr = data[headerMap.testNumber!];
        const sectionName = data[headerMap.name!];
        const correctAnswer = headerMap.correctAnswer !== undefined ? data[headerMap.correctAnswer] : undefined;
        const timeInMinutesStr = headerMap.timeInMinutes !== undefined ? data[headerMap.timeInMinutes] : undefined;
        const scaleChartType = headerMap.scaleChartType !== undefined ? data[headerMap.scaleChartType] : 'old';
        const rowType = headerMap.rowType !== undefined ? data[headerMap.rowType] : 'ANSWER';

        if (!bookId || !testNumberStr || !sectionName) {
            skippedRowCount++;
            skipReason = `A required field (book_id, test_number, or section) was empty in row ${i + 1}.`;
            continue;
        }
        
        const testNumber = parseInt(testNumberStr, 10);
        if (isNaN(testNumber)) {
            skippedRowCount++;
            skipReason = `Invalid number format for test_number in row ${i + 1}.`;
            continue;
        }

        const timeInMinutes = timeInMinutesStr ? parseInt(timeInMinutesStr, 10) : 0;
         if (isNaN(timeInMinutes) && timeInMinutesStr) {
            skippedRowCount++;
            skipReason = `Invalid number format for time field in row ${i + 1}.`;
            continue;
        }

        const testMapKey = `${bookId}_${testNumber}`;
        const existingTestInBatch = batchTests.get(testMapKey);
        const existingTestOnDisk = existingTests.find(t => t.bookId === bookId && t.testNumber === testNumber);
        
        let currentTest = existingTestInBatch || (existingTestOnDisk ? JSON.parse(JSON.stringify(existingTestOnDisk)) : undefined);
        
        if (!currentTest) {
          currentTest = {
            title: `Test ${testNumber}`,
            bookId,
            testNumber,
            version: (headerMap.version !== undefined && data[headerMap.version]) || '1.0.0',
            importedBy: '',
            importedAt: '',
            sections: [],
            scaleChartType: scaleChartType as 'old' | 'new',
          };
        }
        
        const sectionInCsvKey = `${bookId}_${testNumber}_${sectionName.toLowerCase()}`;
        if (sectionsInCsv.has(sectionInCsvKey)) {
            const sectionToClear = currentTest.sections.find(s => s.name.toLowerCase() === sectionName.toLowerCase());
            if (sectionToClear) {
                // This is a complex condition. We only want to clear answers on the first encounter
                // of a section within a given file processing run. A simpler way is to handle this
                // outside or by tracking processed sections. For now, let's refine this logic.
                // A better approach might be to rebuild sections from scratch for a given file.
            }
        }
        
        if (!batchTests.has(testMapKey)) {
          batchTests.set(testMapKey, currentTest);
        }

        currentTest.scaleChartType = scaleChartType as 'old' | 'new';

        let currentSection = currentTest.sections.find(s => s.name.toLowerCase() === sectionName.toLowerCase());
        if (!currentSection) {
            currentSection = {
                id: sectionName,
                name: sectionName,
                questionCount: 0,
                timeInMinutes: timeInMinutes > 0 ? timeInMinutes : 0,
                answerChoices: ['A', 'B', 'C', 'D', 'E'].slice(0, sectionName === 'Math' ? 5 : 4),
                answers: [],
            };
            currentTest.sections.push(currentSection);
        }

        if (timeInMinutes > 0 && currentSection.timeInMinutes === 0) {
            currentSection.timeInMinutes = timeInMinutes;
        }

        if (rowType === 'ANSWER') {
            if (correctAnswer) {
                currentSection.answers.push(correctAnswer);
            }
            currentSection.questionCount += 1;
        }
    }
    
    return { testsMap: batchTests, skippedRows: skippedRowCount, reason: skipReason };
  };
  

  const handleImport = async () => {
    if (!files || files.length === 0) {
      toast({
        variant: 'destructive',
        title: 'No files selected',
        description: 'Please choose one or more CSV files to import.',
      });
      return;
    }

    setIsParsing(true);
    let cumulativeTestsMap = new Map<string, (Omit<Test, 'id'> & { id?: string })>();
    let totalSkippedRows = 0;
    let lastSkipReason = '';

    for (const file of Array.from(files)) {
        try {
            const text = await file.text();
            // Pass the cumulative map to the parser. The parser will modify it by reference.
            const { testsMap, skippedRows, reason } = parseCSV(text, cumulativeTestsMap);
            if (skippedRows > 0) {
                totalSkippedRows += skippedRows;
                lastSkipReason = reason;
            }
        } catch (error) {
            console.error(`Failed to parse file ${file.name}:`, error);
            toast({
                variant: 'destructive',
                title: `Import Failed for ${file.name}`,
                description: 'The selected CSV file could not be parsed. Please check the format.',
              });
        }
    }

    const allTestsToImport = Array.from(cumulativeTestsMap.values());

    if (allTestsToImport.length > 0) {
        onImport(allTestsToImport);
        let description = `${allTestsToImport.length} test book(s) have been processed from ${files.length} file(s).`;
        if (totalSkippedRows > 0) {
          description += ` ${totalSkippedRows} rows were skipped. Last reason: ${lastSkipReason}`;
        }
        toast({
          title: 'Import Successful',
          description,
        });
        onOpenChange(false);
        setFiles(null);
    } else {
         if (!toasts.some(t => t.variant === 'destructive' && t.title === 'Import Failed')) {
            toast({
                variant: 'destructive',
                title: 'Import Failed',
                description: 'No valid test data could be parsed from the selected files.',
            });
        }
    }
    setIsParsing(false);
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Import Tests & Answer Keys</DialogTitle>
          <DialogDescription>
            Upload one or more CSV files to add or update test sections and answer keys.
          </DialogDescription>
        </DialogHeader>
        <div className="grid gap-4 py-4">
          <div className="grid gap-2">
            <Label htmlFor="test-file">Test CSV File(s)</Label>
            <Input id="test-file" type="file" accept=".csv" multiple onChange={(e) => setFiles(e.target.files)} />
          </div>
        </div>
        <DialogFooter>
          <Button variant="ghost" onClick={() => onOpenChange(false)}>
            Cancel
          </Button>
          <Button onClick={handleImport} disabled={!files || isParsing}>
            {isParsing ? 'Parsing...' : 'Import'}
            <Upload className="ml-2 h-4 w-4" />
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

function DeleteDialog<T extends { id: string, title?: string, name?: string, type?: string, sectionName?: string }>({
    item,
    open,
    onOpenChange,
    onDelete,
    itemType,
    title,
  }: {
    item: T | null;
    open: boolean;
    onOpenChange: (open: boolean) => void;
    onDelete: (id: string) => void;
    itemType: string;
    title: string;
  }) {
    if (!item) return null;
  
    return (
      <AlertDialog open={open} onOpenChange={onOpenChange}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Are you absolutely sure?</AlertDialogTitle>
            <AlertDialogDescription>
              This action cannot be undone. This will permanently delete the {itemType}{' '}
              <span className="font-semibold">{title}</span>.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction onClick={() => onDelete(item.id)}>
              Delete
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    );
}

function DetailsDialog({
    item,
    open,
    onOpenChange,
    title
  }: {
    item: object | null;
    open: boolean;
    onOpenChange: (open: boolean) => void;
    title: string;
  }) {
    if (!item) return null;
  
    return (
      <Dialog open={open} onOpenChange={onOpenChange}>
        <DialogContent className="max-w-2xl">
          <DialogHeader>
            <DialogTitle>Details: {title}</DialogTitle>
            <DialogDescription>
              Viewing the raw data for the selected item as it exists in the database.
            </DialogDescription>
          </DialogHeader>
          <div className="max-h-[60vh] overflow-y-auto rounded-md bg-muted p-4">
            <pre className="text-xs">{JSON.stringify(item, null, 2)}</pre>
          </div>
          <DialogFooter>
            <Button onClick={() => onOpenChange(false)}>Close</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    );
  }

export default function TestsPage() {
  const [isImportTestOpen, setIsImportTestOpen] = useState(false);
  const [isImportScaleChartOpen, setIsImportScaleChartOpen] = useState(false);
  
  const [itemToView, setItemToView] = useState<object | null>(null);
  const [itemToDelete, setItemToDelete] = useState<{ id: string, title?: string, type?: string, sectionName?: string } | null>(null);
  
  const [dialogType, setDialogType] = useState<'test' | 'scaleChart' | null>(null);

  const { user } = useAuth();
  const { tests, isLoading: isTestsLoading, addOrUpdateTests, deleteTest } = useTests();
  const { scaleCharts, isLoading: isChartsLoading, addOrUpdateScaleCharts, deleteScaleChart } = useScaleCharts();

  const handleImportTests = (testsToImport: (Omit<Test, 'id'> & { id?: string })[]) => {
    if (user) {
      addOrUpdateTests(testsToImport, user);
    } else {
      console.error("Cannot import: User is not authenticated.");
    }
  };

  const handleImportScaleCharts = (charts: Omit<ScaleChart, 'id'>[]) => {
    addOrUpdateScaleCharts(charts);
  }

  const handleDeleteClick = (item: any, type: 'test' | 'scaleChart') => {
    setItemToDelete(item);
    setDialogType(type);
  };
  
  const handleViewDetailsClick = (item: any, type: 'test' | 'scaleChart') => {
    setItemToView(item);
    setDialogType(type);
  }

  const confirmDelete = (itemId: string) => {
    if (dialogType === 'test') {
        deleteTest(itemId);
    } else if (dialogType === 'scaleChart') {
        deleteScaleChart(itemId);
    }
    setItemToDelete(null);
    setDialogType(null);
  };

  const closeDialogs = () => {
    setItemToDelete(null);
    setItemToView(null);
    setDialogType(null);
  }

  const isLoading = isTestsLoading || isChartsLoading;

  return (
    <div className="flex-1 space-y-4">
      <PageHeader
        title="Tests & Scales"
        description="Manage test data and scoring scales for the platform."
      />
      <div className="p-4 pt-0 sm:p-6 sm:pt-0 lg:p-8 lg:pt-0">
      <Tabs defaultValue="tests" className="space-y-4">
          <TabsList>
            <TabsTrigger value="tests">Imported Tests</TabsTrigger>
            <TabsTrigger value="charts">Scale Charts</TabsTrigger>
          </TabsList>
          <TabsContent value="tests">
            <Card>
                <CardHeader className="flex flex-row items-start justify-between">
                    <div>
                        <CardTitle className="font-headline">Imported Tests</CardTitle>
                        <CardDescription>
                        A list of all tests available on the platform.
                        </CardDescription>
                    </div>
                    <Button onClick={() => setIsImportTestOpen(true)} disabled={isLoading}>
                      <FileUp className="mr-2 h-4 w-4" /> Import Tests & Keys
                    </Button>
                </CardHeader>
                <CardContent>
                    {isLoading ? (
                        <div className="space-y-4">
                            <Skeleton className="h-12 w-full" />
                            <Skeleton className="h-12 w-full" />
                            <Skeleton className="h-12 w-full" />
                        </div>
                    ) : (
                    <Table>
                    <TableHeader>
                        <TableRow>
                        <TableHead>Title</TableHead>
                        <TableHead>Test No.</TableHead>
                        <TableHead>Book ID</TableHead>
                        <TableHead>Chart Type</TableHead>
                        <TableHead>Sections</TableHead>
                        <TableHead>
                            <span className="sr-only">Actions</span>
                        </TableHead>
                        </TableRow>
                    </TableHeader>
                    <TableBody>
                        {tests.map((test) => (
                        <TableRow key={test.id}>
                            <TableCell className="font-medium">{test.title}</TableCell>
                            <TableCell>{test.testNumber}</TableCell>
                            <TableCell>
                            <Badge variant="outline">{test.bookId}</Badge>
                            </TableCell>
                            <TableCell>
                                <Badge variant="secondary">{test.scaleChartType}</Badge>
                            </TableCell>
                            <TableCell>
                            <div className="flex flex-wrap gap-1">
                                {test.sections.map((section) => (
                                <Badge key={section.id} variant="secondary">
                                    {section.name}
                                </Badge>
                                ))}
                            </div>
                            </TableCell>
                            <TableCell>
                            <DropdownMenu>
                                <DropdownMenuTrigger asChild>
                                <Button
                                    aria-haspopup="true"
                                    size="icon"
                                    variant="ghost"
                                >
                                    <MoreHorizontal className="h-4 w-4" />
                                    <span className="sr-only">Toggle menu</span>
                                </Button>
                                </DropdownMenuTrigger>
                                <DropdownMenuContent align="end">
                                <DropdownMenuItem onClick={() => handleViewDetailsClick(test, 'test')}>
                                    View Details
                                </DropdownMenuItem>
                                <DropdownMenuItem 
                                    className="text-destructive focus:text-destructive focus:bg-destructive/10"
                                    onClick={() => handleDeleteClick(test, 'test')}
                                >
                                    Delete
                                </DropdownMenuItem>
                                </DropdownMenuContent>
                            </DropdownMenu>
                            </TableCell>
                        </TableRow>
                        ))}
                    </TableBody>
                    </Table>
                    )}
                </CardContent>
                </Card>
            </TabsContent>
            <TabsContent value="charts">
                <Card>
                    <CardHeader className="flex flex-row items-start justify-between">
                        <div>
                            <CardTitle className="font-headline">Imported Scale Charts</CardTitle>
                            <CardDescription>
                            A list of all scoring scales available on the platform.
                            </CardDescription>
                        </div>
                        <Button variant="secondary" onClick={() => setIsImportScaleChartOpen(true)} disabled={isLoading}>
                            <Scale className="mr-2 h-4 w-4" /> Import Scale Charts
                        </Button>
                    </CardHeader>
                    <CardContent>
                    {isLoading ? (
                        <div className="space-y-4">
                            <Skeleton className="h-12 w-full" />
                            <Skeleton className="h-12 w-full" />
                            <Skeleton className="h-12 w-full" />
                        </div>
                    ) : (
                    <Table>
                        <TableHeader>
                            <TableRow>
                            <TableHead>Type</TableHead>
                            <TableHead>Section</TableHead>
                            <TableHead>Total Points</TableHead>
                            <TableHead>
                                <span className="sr-only">Actions</span>
                            </TableHead>
                            </TableRow>
                        </TableHeader>
                        <TableBody>
                            {scaleCharts.map((chart) => (
                            <TableRow key={chart.id}>
                                <TableCell>
                                <Badge variant={chart.type === 'new' ? 'default' : 'secondary'}>{chart.type}</Badge>
                                </TableCell>
                                <TableCell className="font-medium">{chart.sectionName}</TableCell>
                                <TableCell>{chart.scale.length}</TableCell>
                                <TableCell>
                                <DropdownMenu>
                                    <DropdownMenuTrigger asChild>
                                    <Button aria-haspopup="true" size="icon" variant="ghost">
                                        <MoreHorizontal className="h-4 w-4" />
                                        <span className="sr-only">Toggle menu</span>
                                    </Button>
                                    </DropdownMenuTrigger>
                                    <DropdownMenuContent align="end">
                                    <DropdownMenuItem onClick={() => handleViewDetailsClick(chart, 'scaleChart')}>
                                        View Details
                                    </DropdownMenuItem>
                                    <DropdownMenuItem
                                        className="text-destructive focus:text-destructive focus:bg-destructive/10"
                                        onClick={() => handleDeleteClick(chart, 'scaleChart')}
                                    >
                                        Delete
                                    </DropdownMenuItem>
                                    </DropdownMenuContent>
                                </DropdownMenu>
                                </TableCell>
                            </TableRow>
                            ))}
                        </TableBody>
                        </Table>
                    )}
                    </CardContent>
                </Card>
            </TabsContent>
      </Tabs>
      </div>

      <ImportTestDialog
        open={isImportTestOpen}
        onOpenChange={setIsImportTestOpen}
        onImport={handleImportTests}
        existingTests={tests}
      />
      <ImportScaleChartDialog
        open={isImportScaleChartOpen}
        onOpenChange={setIsImportScaleChartOpen}
        onImport={handleImportScaleCharts}
      />
      <DeleteDialog
        item={itemToDelete}
        open={!!itemToDelete}
        onOpenChange={closeDialogs}
        onDelete={confirmDelete}
        itemType={dialogType === 'test' ? 'Test' : 'Scale Chart'}
        title={dialogType === 'test' ? (itemToDelete as Test)?.title || '' : `${(itemToDelete as ScaleChart)?.type} - ${(itemToDelete as ScaleChart)?.sectionName}` || ''}
      />
       <DetailsDialog
        item={itemToView}
        open={!!itemToView}
        onOpenChange={closeDialogs}
        title={dialogType === 'test' ? (itemToView as Test)?.title || '' : `${(itemToView as ScaleChart)?.type} - ${(itemToView as ScaleChart)?.sectionName}` || ''}
      />
    </div>
  );
}

    
