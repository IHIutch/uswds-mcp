<?php
// Render twice to exercise IDs across separate component instances.
$questions = ['Eligibility' => 'Check eligibility.', 'Application' => 'Apply online.'];
foreach (['food', 'housing'] as $prefix):
?>
<div class="usa-accordion usa-accordion--bordered" data-allow-multiple>
<?php foreach (array_keys($questions) as $index => $question):
    $id = htmlspecialchars("$prefix-$index", ENT_QUOTES, 'UTF-8');
?>
  <h3 class="usa-accordion__heading">
    <button type="button" class="usa-accordion__button" aria-controls="<?= $id ?>" aria-expanded="<?= $index === 0 ? 'true' : 'false' ?>"><?= htmlspecialchars($question) ?></button>
  </h3>
  <div id="<?= $id ?>" class="usa-accordion__content usa-prose"><?= htmlspecialchars($questions[$question]) ?></div>
<?php endforeach; ?>
</div>
<?php endforeach; ?>
